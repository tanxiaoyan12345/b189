const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
});

const rooms = {};

// Default draft settings
const defaultDraftSettings = {
  timePerPick: 90, // seconds
  draftOrder: 'random', // 'random' or 'manual'
  numRounds: 16,
  draftStarted: false,
  manualDraftOrder: [], // Array of player names in desired order
  timeoutPunishment: 'none' // 'none', 'autodraft', 'mock'
};

// Default team colors palette
const defaultTeamColors = [
  '#3B82F6', // Blue
  '#10B981', // Emerald
  '#8B5CF6', // Purple
  '#F59E0B', // Amber
  '#EF4444', // Red
  '#06B6D4', // Cyan
  '#84CC16', // Lime
  '#EC4899', // Pink
  '#6B7280', // Gray
  '#F97316', // Orange
  '#14B8A6', // Teal
  '#A855F7'  // Violet
];

// Helper to generate draft order
const generateDraftOrder = (players, orderType, manualOrder = []) => {
  if (orderType === 'manual' && manualOrder.length > 0) {
    // Use manual order, but ensure all current players are included
    const playerNames = players.map(p => p.name || p);
    const manualOrderFiltered = manualOrder.filter(name => playerNames.includes(name));
    
    // Add any missing players to the end
    const missingPlayers = playerNames.filter(name => !manualOrder.includes(name));
    
    return [...manualOrderFiltered, ...missingPlayers];
  } else if (orderType === 'random') {
    // Fisher-Yates shuffle
    const shuffled = [...players];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.map(p => p.name || p);
  } else {
    // Default to join order
    return players.map(p => p.name || p);
  }
};

// Helper to get current picker
const getCurrentPicker = (draftOrder, currentPick, numRounds) => {
  if (!draftOrder || draftOrder.length === 0) return null;
  
  const round = Math.floor(currentPick / draftOrder.length) + 1;
  const pickInRound = currentPick % draftOrder.length;
  
  // Snake draft - reverse order on even rounds
  if (round % 2 === 0) {
    return draftOrder[draftOrder.length - 1 - pickInRound];
  } else {
    return draftOrder[pickInRound];
  }
};

// Helper to emit the current state to all clients in the room
const emitRoomState = (code) => {
  const room = rooms[code];
  if (room) {
    const playerNames = room.players.map((p) => p.name);
    const roomState = {
      players: playerNames,
      commissioner: room.commissioner,
      draftSettings: room.draftSettings,
      draftState: room.draftState,
      teamColors: room.teamColors || {}
    };
    
    // Emit to host
    io.to(room.host).emit("room_state", roomState);
    
    // Emit to all players in the room
    io.to(code).emit("room_update", roomState);
  }
};

// Helper function to handle player timeout
const handlePlayerTimeout = (code) => {
  const room = rooms[code];
  if (!room || !room.draftState.started || room.draftState.finished) {
    return;
  }

  const currentPlayer = room.draftState.currentPlayer;
  if (!currentPlayer) {
    return;
  }

  // Check if timeout punishment is enabled
  const timeoutPunishment = room.draftSettings.timeoutPunishment || 'none';
  
  if (timeoutPunishment === 'autodraft') {
    // For autodraft, we skip the player's pick and move to the next player
    // This simulates the player having their pick made for them (but not really choosing)
    console.log(`Player ${currentPlayer} timed out, applying autodraft punishment - skipping pick`);
    
    // Advance to the next player without making a pick for the timed-out player
    advanceToNextPlayer(code);
  } else if (timeoutPunishment === 'mock') {
    // For mock punishment, we notify clients to play the sound
    // The actual sound playing happens on the client side
    console.log(`Player ${currentPlayer} timed out, applying mock punishment`);
    io.to(code).emit("player_timeout", { player: currentPlayer, punishment: 'mock' });
  }
  // For 'none', we just continue without punishment (the client-side timer just resets)
};

// Helper function to advance to the next player after timeout
const advanceToNextPlayer = (code) => {
  const room = rooms[code];
  if (!room) return;

  // Clear any existing timeout
  if (room.turnTimeoutId) {
    clearTimeout(room.turnTimeoutId);
    room.turnTimeoutId = null;
  }

  // Calculate next player based on current pick and draft order
  const totalPicks = room.draftState.draftOrder.length * room.draftSettings.numRounds;
  
  if (room.draftState.currentPick >= totalPicks - 1) {
    // Draft is finished
    room.draftState.finished = true;
    room.draftState.currentPlayer = null;
  } else {
    // Move to next pick
    room.draftState.currentPick++;
    
    // Set next player
    room.draftState.currentPlayer = getCurrentPicker(
      room.draftState.draftOrder, 
      room.draftState.currentPick, 
      room.draftSettings.numRounds
    );
  }

  // Set a new timeout for the next player if the draft isn't finished
  if (room.draftState.currentPlayer && room.draftSettings.timePerPick > 0) {
    room.turnStartTime = Date.now();
    room.turnTimeoutId = setTimeout(() => {
      handlePlayerTimeout(code);
    }, room.draftSettings.timePerPick * 1000);
  }

  emitRoomState(code);
};

io.on("connection", (socket) => {
  socket.on("create_room", () => {
    const code = Math.random().toString(36).substring(2, 6).toUpperCase();
    rooms[code] = { 
      host: socket.id, 
      players: [],
      commissioner: null, // Will be set when first player joins
      draftSettings: { ...defaultDraftSettings },
      draftState: {
        started: false,
        finished: false,
        currentPick: 0,
        draftOrder: [],
        picks: [], // Array of {round, pick, team, playerName, draftedPlayer}
        currentPlayer: null
      },
      teamColors: {}, // Player name -> color mapping
      turnStartTime: null, // Timestamp when current player's turn started
      turnTimeoutId: null // Timeout ID for current turn
    };
    socket.join(code);
    socket.emit("room_created", { code });
    emitRoomState(code); // Send initial empty state
  });

  socket.on("join_room", ({ code, name }) => {
    const room = rooms[code];
    if (!room) {
      socket.emit("error", "Room not found");
      return;
    }

    // Prevent duplicate player names
    if (room.players.some((p) => p.name === name)) {
      socket.emit("error", "Name is already taken");
      return;
    }

    // Prevent joining during active draft
    if (room.draftState.started && !room.draftState.finished) {
      socket.emit("error", "Cannot join during active draft");
      return;
    }

    // First player to join becomes the commissioner
    const isCommissioner = room.players.length === 0;
    if (isCommissioner) {
      room.commissioner = name;
    }

    room.players.push({ id: socket.id, name, isCommissioner });
    socket.join(code);
    
    // Assign default team color if not already set
    if (!room.teamColors[name]) {
      const playerIndex = room.players.length - 1;
      room.teamColors[name] = defaultTeamColors[playerIndex % defaultTeamColors.length];
    }
    
    // Emit join confirmation to the player
    socket.emit("join_confirmed", { isCommissioner, draftSettings: room.draftSettings });
    
    emitRoomState(code); // Notify all clients of the new player
  });

  socket.on("rejoin_room", ({ code, name, isHost }) => {
    const room = rooms[code];
    if (!room) {
      socket.emit("error", "Room not found on rejoin");
      return;
    }

    socket.join(code);
    if (isHost) {
      room.host = socket.id;
    } else {
      const player = room.players.find((p) => p.name === name);
      if (player) {
        player.id = socket.id;
      } else {
        // If player wasn't in the list, add them back
        const isCommissioner = name === room.commissioner;
        room.players.push({ id: socket.id, name, isCommissioner });
      }
      
      // Assign default team color if not already set
      if (!room.teamColors[name]) {
        const playerIndex = room.players.findIndex(p => p.name === name);
        room.teamColors[name] = defaultTeamColors[playerIndex % defaultTeamColors.length];
      }
      
      // Send rejoin confirmation to the player
      const isCommissioner = name === room.commissioner;
      socket.emit("join_confirmed", { isCommissioner, draftSettings: room.draftSettings });
    }
    emitRoomState(code); // Send updated state to all clients
  });

  socket.on("update_draft_settings", ({ code, settings }) => {
    const room = rooms[code];
    if (!room) {
      socket.emit("error", "Room not found");
      return;
    }

    // Verify that the requester is the commissioner
    const player = room.players.find((p) => p.id === socket.id);
    if (!player || !player.isCommissioner) {
      socket.emit("error", "Only the commissioner can update draft settings");
      return;
    }

    // Prevent settings changes during active draft
    if (room.draftState.started && !room.draftState.finished) {
      socket.emit("error", "Cannot change settings during active draft");
      return;
    }

    // Update the settings
    room.draftSettings = { ...room.draftSettings, ...settings };
    
    // Emit updated settings to all clients
    emitRoomState(code);
  });

  socket.on("update_team_color", ({ code, playerName, color }) => {
    const room = rooms[code];
    if (!room) {
      socket.emit("error", "Room not found");
      return;
    }

    // Verify the player exists in the room
    const player = room.players.find((p) => p.name === playerName);
    if (!player) {
      socket.emit("error", "Player not found");
      return;
    }

    // Update the team color
    room.teamColors[playerName] = color;
    
    // Emit updated state to all clients
    emitRoomState(code);
  });

  socket.on("start_draft", ({ code }) => {
    const room = rooms[code];
    if (!room) {
      socket.emit("error", "Room not found");
      return;
    }

    // Verify that the requester is the commissioner
    const player = room.players.find((p) => p.id === socket.id);
    if (!player || !player.isCommissioner) {
      socket.emit("error", "Only the commissioner can start the draft");
      return;
    }

    // Check if draft is already started
    if (room.draftState.started) {
      socket.emit("error", "Draft is already started");
      return;
    }

    // Need at least 1 player to start draft
    if (room.players.length < 1) {
      socket.emit("error", "Need at least 1 player to start draft");
      return;
    }

    // Generate draft order
    const draftOrder = generateDraftOrder(room.players.map(p => p.name), room.draftSettings.draftOrder, room.draftSettings.manualDraftOrder);
    
    // Start the draft
    room.draftState = {
      started: true,
      finished: false,
      currentPick: 0,
      draftOrder: draftOrder,
      picks: [],
      currentPlayer: draftOrder[0]
    };

    // Update settings to mark draft as started
    room.draftSettings.draftStarted = true;

    // Set up timeout for the first player if time limit is set
    if (room.draftSettings.timePerPick > 0) {
      room.turnStartTime = Date.now();
      room.turnTimeoutId = setTimeout(() => {
        handlePlayerTimeout(code);
      }, room.draftSettings.timePerPick * 1000);
    }

    emitRoomState(code);
  });

  socket.on("make_pick", ({ code, draftedPlayer }) => {
    const room = rooms[code];
    if (!room) {
      socket.emit("error", "Room not found");
      return;
    }

    const player = room.players.find((p) => p.id === socket.id);
    if (!player) {
      socket.emit("error", "Player not found");
      return;
    }

    // Check if draft is active
    if (!room.draftState.started || room.draftState.finished) {
      socket.emit("error", "Draft is not active");
      return;
    }

    // Check if it's this player's turn
    if (player.name !== room.draftState.currentPlayer) {
      socket.emit("error", "It's not your turn to pick");
      return;
    }

    // Check if player is already drafted
    if (room.draftState.picks.some(pick => pick.draftedPlayer.playerID === draftedPlayer.playerID)) {
      socket.emit("error", "This player has already been drafted");
      return;
    }

    // Calculate round and pick number
    const round = Math.floor(room.draftState.currentPick / room.draftState.draftOrder.length) + 1;
    const pickInRound = (room.draftState.currentPick % room.draftState.draftOrder.length) + 1;
    
    // Add the pick
    const pick = {
      round: round,
      pick: pickInRound,
      team: player.name,
      draftedPlayer: draftedPlayer,
      overall: room.draftState.currentPick + 1
    };

    room.draftState.picks.push(pick);
    room.draftState.currentPick++;

    // Check if draft is finished
    const totalPicks = room.draftState.draftOrder.length * room.draftSettings.numRounds;
    if (room.draftState.currentPick >= totalPicks) {
      room.draftState.finished = true;
      room.draftState.currentPlayer = null;
    } else {
      // Set next player
      room.draftState.currentPlayer = getCurrentPicker(
        room.draftState.draftOrder, 
        room.draftState.currentPick, 
        room.draftSettings.numRounds
      );
    }

    // Clear the timeout for the current player
    if (room.turnTimeoutId) {
      clearTimeout(room.turnTimeoutId);
      room.turnTimeoutId = null;
    }

    // Set up timeout for the next player if draft isn't finished
    if (room.draftState.currentPlayer && room.draftSettings.timePerPick > 0 && !room.draftState.finished) {
      room.turnStartTime = Date.now();
      room.turnTimeoutId = setTimeout(() => {
        handlePlayerTimeout(code);
      }, room.draftSettings.timePerPick * 1000);
    }

    emitRoomState(code);
  });

  socket.on("leave_room", ({ code, name }) => {
    const room = rooms[code];
    if (room) {
      const leavingPlayer = room.players.find((p) => p.name === name);
      room.players = room.players.filter((p) => p.name !== name);
      
      // If the commissioner left, make the next player (if any) the commissioner
      if (leavingPlayer && leavingPlayer.isCommissioner && room.players.length > 0) {
        room.commissioner = room.players[0].name;
        room.players[0].isCommissioner = true;
      } else if (room.players.length === 0) {
        room.commissioner = null;
      }
      
      // If the leaving player was the current player whose turn it was, handle timeout
      if (room.draftState.currentPlayer === name && room.draftState.started && !room.draftState.finished) {
        // Clear the timeout and advance to next player
        if (room.turnTimeoutId) {
          clearTimeout(room.turnTimeoutId);
          room.turnTimeoutId = null;
        }
        advanceToNextPlayer(code);
      }
      
      emitRoomState(code); // Notify all clients that player left
    }
  });

  socket.on("end_draft", ({ code }) => {
    const room = rooms[code];
    if (room) {
      // Clear any active timeout
      if (room.turnTimeoutId) {
        clearTimeout(room.turnTimeoutId);
        room.turnTimeoutId = null;
      }
      
      io.to(code).emit("draft_ended");
      delete rooms[code];
    }
  });

  socket.on("test_connection", ({ message }) => {
    socket.emit("test_response", { message: "pong" });
  });

  socket.on("request_draft_image", ({ code, requesterName }) => {
    const room = rooms[code];
    if (!room) {
      socket.emit("error", "Room not found");
      return;
    }

    // Verify the requester is in the room
    const player = room.players.find((p) => p.name === requesterName);
    if (!player) {
      socket.emit("error", "Player not found in room");
      return;
    }

    // Forward the request to the host
    io.to(room.host).emit("image_request", { requesterName });
  });

  socket.on("draft_image_generated", ({ code, imageData }) => {
    const room = rooms[code];
    if (!room) {
      socket.emit("error", "Room not found");
      return;
    }

    // Verify the request is coming from the host
    if (socket.id !== room.host) {
      socket.emit("error", "Only the host can generate draft images");
      return;
    }

    // Validate image size to prevent socket issues
    if (!imageData || typeof imageData !== 'string') {
      console.warn('Invalid image data received from host');
      socket.emit("error", "Invalid image data");
      return;
    }

    // More conservative size limits to prevent mobile issues
    const imageSizeLimit = 2500000; // 2.5MB limit (reduced from 10MB)
    if (imageData.length > imageSizeLimit) {
      console.warn('Image too large for transmission, skipping:', imageData.length, 'characters');
      socket.emit("error", `Generated image is too large to share (${Math.round(imageData.length / 1000000)}MB). Try reducing draft size or use a smaller scale.`);
      return;
    }

    try {
      // Count the number of players in the room for logging
      const playerCount = room.players.length;
      console.log(`Broadcasting draft image to ${playerCount} players, size: ${Math.round(imageData.length / 1000)}KB`);
      
      // Send the image to all players in the room (but not back to the host)
      // Use a more conservative approach - send to each player individually with error handling
      room.players.forEach(player => {
        try {
          io.to(player.id).emit("draft_image_received", { imageData });
        } catch (playerError) {
          console.error(`Failed to send image to player ${player.name}:`, playerError);
        }
      });
      
    } catch (error) {
      console.error('Failed to broadcast image:', error);
      socket.emit("error", "Failed to share draft image");
    }
  });

  socket.on("disconnect", () => {
    for (const code in rooms) {
      const room = rooms[code];
      const player = room.players.find((p) => p.id === socket.id);
      if (player) {
        room.players = room.players.filter((p) => p.id !== socket.id);
        
        // If the commissioner disconnected, make the next player (if any) the commissioner
        if (player.isCommissioner && room.players.length > 0) {
          room.commissioner = room.players[0].name;
          room.players[0].isCommissioner = true;
        } else if (room.players.length === 0) {
          room.commissioner = null;
        }
        
        emitRoomState(code); // Notify all clients
        break;
      }
      if (room.host === socket.id) {
        io.to(code).emit("draft_ended");
        delete rooms[code];
        break;
      }
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
