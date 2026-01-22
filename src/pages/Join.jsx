import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { io } from "socket.io-client";
import { LogIn, LogOut, Tv, Settings, Play, Users, Search, Filter, UserCheck, Star, Camera, Trophy, FileText, Clipboard, Link } from "lucide-react";
import DraftSettings from "../components/DraftSettings";
import playersData from "../data/adp_enriched.json";

const socket = io(import.meta.env.VITE_SOCKET_SERVER);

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

export default function Join() {
  const { code: urlCode } = useParams();
  const [name, setName] = useState(() => localStorage.getItem("playerName") || "");
  const [code, setCode] = useState(() => urlCode || localStorage.getItem("roomCode") || "");
  const [joined, setJoined] = useState(() => {
    return !!(localStorage.getItem("roomCode") && localStorage.getItem("playerName"));
  });
  const [isCommissioner, setIsCommissioner] = useState(false);
  const [draftSettings, setDraftSettings] = useState({
    timePerPick: 90,
    draftOrder: 'random',
    punishment: 'none',
    numRounds: 16,
    draftStarted: false
  });
  const [draftState, setDraftState] = useState({
    started: false,
    finished: false,
    currentPick: 0,
    draftOrder: [],
    picks: [],
    currentPlayer: null
  });
  const [showSettings, setShowSettings] = useState(false);
  const [roomState, setRoomState] = useState({ players: [], commissioner: null, teamColors: {} });
  
  // Draft interface state
  const [activeTab, setActiveTab] = useState("players");
  const [searchTerm, setSearchTerm] = useState("");
  const [positionFilter, setPositionFilter] = useState("ALL");
  
  // Favorites state
  const [favorites, setFavorites] = useState(() => {
    const saved = localStorage.getItem("draftFavorites");
    return saved ? JSON.parse(saved) : [];
  });
  
  // Double-tap state
  const [lastTap, setLastTap] = useState(null);
  
  // Draft image state
  const [draftImage, setDraftImage] = useState(null);
  const [imageTimeout, setImageTimeout] = useState(false);
  const [imageRequested, setImageRequested] = useState(false);
  const [connectionStable, setConnectionStable] = useState(true);

  // Monitor connection stability
  useEffect(() => {
    let connectionCheckInterval;
    
    const checkConnection = () => {
      if (socket.connected) {
        setConnectionStable(true);
      } else {
        setConnectionStable(false);
        console.warn('Socket connection lost, will retry...');
      }
    };
    
    connectionCheckInterval = setInterval(checkConnection, 5000);
    
    return () => {
      if (connectionCheckInterval) {
        clearInterval(connectionCheckInterval);
      }
    };
  }, []);

  const handleJoin = () => {
    localStorage.setItem("playerName", name);
    localStorage.setItem("roomCode", code);
    socket.emit("join_room", { code, name });
    setJoined(true);
  };

  const handleLeave = () => {
    socket.emit("leave_room", { code, name });
    localStorage.removeItem("playerName");
    localStorage.removeItem("roomCode");
    setJoined(false);
    setIsCommissioner(false);
    setName("");
    setCode(urlCode || "");
  };

  const handleUpdateSettings = (newSettings) => {
    socket.emit("update_draft_settings", { code, settings: newSettings });
  };

  const handleStartDraft = () => {
    socket.emit("start_draft", { code });
  };

  const handleMakePick = (selectedPlayer) => {
    socket.emit("make_pick", { code, draftedPlayer: selectedPlayer });
  };

  const handleTeamColorChange = (playerName, color) => {
    if (code) {
      socket.emit("update_team_color", { code, playerName, color });
    }
  };

  const toggleFavorite = (playerId) => {
    setFavorites(prev => {
      const newFavorites = prev.includes(playerId)
        ? prev.filter(id => id !== playerId)
        : [...prev, playerId];
      localStorage.setItem("draftFavorites", JSON.stringify(newFavorites));
      return newFavorites;
    });
  };

  const handlePlayerTap = (player) => {
    if (!isMyTurn) return;
    
    const now = Date.now();
    const tapThreshold = 3000; // 3 second window for second tap
    
    if (lastTap && lastTap.playerId === player.playerID && (now - lastTap.timestamp) < tapThreshold) {
      // Double tap detected - draft the player
      handleMakePick(player);
      setLastTap(null);
    } else {
      // First tap - set up for potential double tap
      setLastTap({ playerId: player.playerID, timestamp: now });
      
      // Clear the tap after the threshold
      setTimeout(() => {
        setLastTap(prev => {
          if (prev && prev.playerId === player.playerID && prev.timestamp === now) {
            return null;
          }
          return prev;
        });
      }, tapThreshold);
    }
  };

  const handleRequestDraftImage = () => {
    if (draftImage) {
      // Already have image, just save it
      handleSaveDraftImage();
      return;
    }
    
    // Check connection stability first
    if (!connectionStable) {
      alert("Connection is unstable. Please wait and try again.");
      return;
    }
    
    // Check draft size and warn user on mobile
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const totalPicks = draftState.picks.length;
    
    if (isMobile && totalPicks > 100) {
      const proceed = confirm(`This is a large draft (${totalPicks} picks). Image generation on mobile may cause connection issues. Continue?`);
      if (!proceed) return;
    }
    
    // Request image from host
    socket.emit("test_connection", { message: "ping" });
    
    setImageRequested(true);
    socket.emit("request_draft_image", { code, requesterName: name });
    
    // Set timeout for request with longer time for large drafts
    const timeoutDuration = totalPicks > 100 ? 30000 : 15000;
    setTimeout(() => {
      if (!draftImage) {
        setImageTimeout(true);
        setImageRequested(false);
      }
    }, timeoutDuration);
  };

  const handleSaveDraftImage = () => {
    if (!draftImage) {
      alert("Draft image is not available. Please try requesting it again.");
      return;
    }
    
    // Create download link
    const link = document.createElement('a');
    link.download = `draft-results-${new Date().toISOString().split('T')[0]}.png`;
    link.href = draftImage;
    link.click();
  };

  // Additional sharing functions
  const handleShareImage = async () => {
    if (!draftImage) {
      alert('Please request the draft image first');
      return;
    }
    
    try {
      // Convert data URL to blob
      const response = await fetch(draftImage);
      const blob = await response.blob();
      const file = new File([blob], 'draft-results.png', { type: 'image/png' });
      
      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Draft Results',
          text: 'Check out our fantasy draft results!',
          files: [file]
        });
      } else {
        // Fallback: download the image
        handleSaveDraftImage();
      }
    } catch (error) {
      console.error('Error sharing image:', error);
      alert('Could not share image. Image downloaded instead.');
      handleSaveDraftImage();
    }
  };

  const generateCSVData = () => {
    const headers = ['Team', 'Player Name', 'Position', 'NFL Team', 'Pick #', 'Round', 'ADP'];
    const rows = draftState.picks
      .sort((a, b) => a.overall - b.overall)
      .map(pick => {
        // Calculate round from overall pick and draft order length
        const round = Math.floor((pick.overall - 1) / draftState.draftOrder.length) + 1;
        
        return [
          pick.team,
          pick.draftedPlayer.longName,
          pick.draftedPlayer.position,
          pick.draftedPlayer.team,
          pick.overall,
          round,
          pick.draftedPlayer.overallADP
        ];
      });
    
    return [headers, ...rows].map(row => 
      row.map(cell => `"${cell}"`).join(',')
    ).join('\n');
  };

  const handleShareCSV = () => {
    const csvData = generateCSVData();
    
    if (navigator.clipboard) {
      navigator.clipboard.writeText(csvData).then(() => {
        alert('CSV data copied to clipboard!');
      }).catch(() => {
        alert('Failed to copy CSV data to clipboard');
      });
    } else {
      // Fallback for older browsers
      const textArea = document.createElement('textarea');
      textArea.value = csvData;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand('copy');
        alert('CSV data copied to clipboard!');
      } catch (error) {
        alert('Failed to copy CSV data to clipboard');
      }
      document.body.removeChild(textArea);
    }
  };

  const generateTextSummary = () => {
    let summary = `🏈 DRAFT RESULTS\n\n`;
    
    draftState.draftOrder.forEach((teamName) => {
      const teamPicks = draftState.picks.filter(pick => pick.team === teamName);
      summary += `📋 ${teamName.toUpperCase()}\n`;
      
      teamPicks
        .sort((a, b) => a.overall - b.overall)
        .forEach(pick => {
          summary += `  ${pick.overall}. ${pick.draftedPlayer.longName} (${pick.draftedPlayer.position}, ${pick.draftedPlayer.team})\n`;
        });
      summary += '\n';
    });
    
    return summary;
  };

  const handleShareText = () => {
    const textSummary = generateTextSummary();
    
    if (navigator.share) {
      navigator.share({
        title: 'Draft Results',
        text: textSummary
      }).catch(() => {
        // Fallback: copy to clipboard
        navigator.clipboard.writeText(textSummary).then(() => {
          alert('Draft results copied to clipboard!');
        });
      });
    } else {
      navigator.clipboard.writeText(textSummary).then(() => {
        alert('Draft results copied to clipboard!');
      });
    }
  };

  const handleCopyLink = () => {
    try {
      // Prepare draft data for encoding
      const draftDataToShare = {
        draftState: {
          draftOrder: draftState.draftOrder,
          picks: draftState.picks,
          started: draftState.started,
          finished: draftState.finished
        },
        draftSettings: {
          numRounds: draftSettings.numRounds,
          timePerPick: draftSettings.timePerPick,
          draftOrder: draftSettings.draftOrder
        },
        teamColors: roomState.teamColors || {},
        timestamp: new Date().toISOString(),
        totalPicks: draftState.picks.length
      };
      
      // Encode the data to base64
      const jsonString = JSON.stringify(draftDataToShare);
      const encodedData = btoa(jsonString);
      
      // Create the shareable URL
      const shareUrl = `${window.location.origin}/share/${encodedData}`;
      
      navigator.clipboard.writeText(shareUrl).then(() => {
        alert('Shareable draft results link copied to clipboard!');
      }).catch(() => {
        alert('Failed to copy link to clipboard');
      });
    } catch (error) {
      console.error('Failed to create shareable link:', error);
      alert('Failed to create shareable link');
    }
  };

  useEffect(() => {
    if (joined && code && name) {
      socket.emit("rejoin_room", { code, name });
    }

    socket.on("join_confirmed", ({ isCommissioner: commissionerStatus, draftSettings: settings }) => {
      setIsCommissioner(commissionerStatus);
      setDraftSettings(settings);
    });

    socket.on("room_update", ({ players, commissioner, draftSettings: settings, draftState: state, teamColors }) => {
      setRoomState({ players, commissioner, teamColors: teamColors || {} });
      setDraftSettings(settings);
      setDraftState(state || {
        started: false,
        finished: false,
        currentPick: 0,
        draftOrder: [],
        picks: [],
        currentPlayer: null
      });
      setIsCommissioner(name === commissioner);
    });

    socket.on("draft_ended", () => {
      alert("The host has ended the draft.");
      handleLeave();
    });

    socket.on("draft_image_received", ({ imageData }) => {
      try {
        // Validate image data before setting
        if (!imageData || typeof imageData !== 'string') {
          console.error('Invalid image data received');
          setImageTimeout(true);
          setImageRequested(false);
          return;
        }
        
        // Check if image is reasonable size for mobile
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        if (isMobile && imageData.length > 3000000) { // 3MB limit for mobile
          console.warn('Image too large for mobile, skipping');
          alert('Draft image is too large for your device. Try requesting again or use a computer.');
          setImageTimeout(true);
          setImageRequested(false);
          return;
        }
        
        setDraftImage(imageData);
        setImageRequested(false);
        setImageTimeout(false);
      } catch (error) {
        console.error('Error processing received image:', error);
        setImageTimeout(true);
        setImageRequested(false);
      }
    });

    socket.on("connect", () => {
      console.log('Socket connected');
      setConnectionStable(true);
    });

    socket.on("disconnect", (reason) => {
      console.log('Socket disconnected:', reason);
      setConnectionStable(false);
      
      // If disconnected while requesting image, reset state
      if (imageRequested) {
        setImageRequested(false);
        setImageTimeout(true);
      }
    });

    socket.on("connect_error", (error) => {
      console.error('Socket connection error:', error);
      setConnectionStable(false);
    });

    socket.on("test_response", ({ message }) => {
      // Test response received
    });

    socket.on("error", (msg) => {
      alert(msg);
      if (msg === "Room not found" || msg === "Room not found on rejoin") {
      handleLeave();
      }
    });

    return () => {
      socket.off("join_confirmed");
      socket.off("room_update");
      socket.off("error");
      socket.off("draft_ended");
      socket.off("draft_image_received");
      socket.off("connect");
      socket.off("disconnect");
      socket.off("test_response");
    };
  }, [joined, code, name]);

  const canStartDraft = isCommissioner && !draftState.started && roomState.players.length >= 1;
  const isDraftActive = draftState.started && !draftState.finished;
  const isDraftCompleted = draftState.started && draftState.finished;

  // Set timeout for image loading when draft completes
  useEffect(() => {
    if (isDraftCompleted && !draftImage && !imageTimeout) {
      const timer = setTimeout(() => {
        setImageTimeout(true);
      }, 15000); // 15 second timeout
      
      return () => clearTimeout(timer);
    }
  }, [isDraftCompleted, draftImage, imageTimeout]);
  const isMyTurn = isDraftActive && draftState.currentPlayer === name;
  
  // Determine if current player is next (accounting for snake draft)
  const isMyNext = (() => {
    if (!isDraftActive || !draftState.draftOrder || draftState.draftOrder.length === 0) return false;
    
    const nextPickNumber = draftState.currentPick + 1;
    const nextRound = Math.floor(nextPickNumber / draftState.draftOrder.length) + 1;
    const nextPositionInRound = nextPickNumber % draftState.draftOrder.length;
    
    let nextPlayer;
    if (nextRound % 2 === 1) {
      // Odd rounds: normal order (1, 2, 3, 4...)
      nextPlayer = draftState.draftOrder[nextPositionInRound];
    } else {
      // Even rounds: reverse order (4, 3, 2, 1...)
      nextPlayer = draftState.draftOrder[draftState.draftOrder.length - 1 - nextPositionInRound];
    }
    
    return nextPlayer === name;
  })();

  // Get my drafted players
  const myDraftedPlayers = draftState.picks.filter(pick => pick.team === name);

  // Filter and search players
  const draftedPlayerIds = draftState.picks.map(pick => pick.draftedPlayer.playerID);
  const availablePlayers = playersData.filter(player => 
    !draftedPlayerIds.includes(player.playerID) && 
    player.playerID !== "" // Filter out players with empty playerIDs
  );
  
  const filteredPlayers = availablePlayers
    .filter(player => {
      const matchesSearch = player.longName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           player.team.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (player.position === "DST" && (searchTerm.toLowerCase().includes("def") || searchTerm.toLowerCase().includes("defense")));
      const matchesPosition = positionFilter === "ALL" || player.position === positionFilter;
      return matchesSearch && matchesPosition;
    })
    .sort((a, b) => {
      // Sort by favorite status first (favorites on top), then by ADP
      const aIsFavorite = favorites.includes(a.playerID);
      const bIsFavorite = favorites.includes(b.playerID);
      
      if (aIsFavorite && !bIsFavorite) return -1;
      if (!aIsFavorite && bIsFavorite) return 1;
      
      // If both are favorites or both are not favorites, sort by ADP
      return (a.overallADP || 999) - (b.overallADP || 999);
    });

  const positions = ["ALL", "QB", "RB", "WR", "TE", "K", "DST"];

  // Draft completed view - show player's complete team
  if (isDraftCompleted && joined) {
    const myFinalTeam = draftState.picks.filter(pick => pick.team === name);
    const myTeamColor = roomState.teamColors[name] || defaultTeamColors[roomState.players.indexOf(name) % defaultTeamColors.length];
    
    // Group picks by position
    const teamByPosition = myFinalTeam.reduce((acc, pick) => {
      const pos = pick.draftedPlayer.position;
      if (!acc[pos]) acc[pos] = [];
      acc[pos].push(pick);
      return acc;
    }, {});

    // Detect if desktop (for responsive layout)
    const isDesktop = window.innerWidth >= 768;

    return (
      <div className="h-screen bg-gradient-to-br from-blue-50 via-white to-emerald-50 flex flex-col">
        {/* Header */}
        <header className="bg-gradient-to-r from-blue-100 to-emerald-100 shadow-sm border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Trophy className="w-6 h-6 text-blue-500" />
              <div>
                <h1 className="text-lg font-bold bg-gradient-to-r from-blue-600 to-emerald-600 bg-clip-text text-transparent">
                  DraftBox
                </h1>
                <p className="text-xs text-gray-600 font-medium">Your final team</p>
              </div>
            </div>
            <div className="text-right">
              <div 
                className="flex items-center gap-2 px-3 py-1 rounded-full text-white font-bold"
                style={{ backgroundColor: myTeamColor }}
              >
                <div className="w-2 h-2 bg-white rounded-full"></div>
                {name}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {myFinalTeam.length} picks made
              </p>
            </div>
          </div>
        </header>

        {/* Share Panel */}
        <div className="bg-white border-b border-gray-100 p-3">
          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={handleShareImage}
              disabled={!draftImage}
              className="flex flex-col items-center gap-1 px-2 py-2 bg-blue-50 hover:bg-blue-100 disabled:bg-gray-50 text-blue-600 disabled:text-gray-400 text-xs font-medium rounded-lg transition-colors"
            >
              <Camera className="w-4 h-4" />
              Image
            </button>
            <button
              onClick={handleShareCSV}
              className="flex flex-col items-center gap-1 px-2 py-2 bg-green-50 hover:bg-green-100 text-green-600 text-xs font-medium rounded-lg transition-colors"
            >
              <FileText className="w-4 h-4" />
              CSV
            </button>
            <button
              onClick={handleShareText}
              className="flex flex-col items-center gap-1 px-2 py-2 bg-purple-50 hover:bg-purple-100 text-purple-600 text-xs font-medium rounded-lg transition-colors"
            >
              <Clipboard className="w-4 h-4" />
              Text
            </button>
            <button
              onClick={handleCopyLink}
              className="flex flex-col items-center gap-1 px-2 py-2 bg-gray-50 hover:bg-gray-100 text-gray-600 text-xs font-medium rounded-lg transition-colors"
            >
              <Link className="w-4 h-4" />
              Link
            </button>
          </div>
          {imageRequested && !imageTimeout && (
            <div className="mt-2 text-center text-xs text-blue-600 animate-pulse">
              Generating draft image...
            </div>
          )}
          {imageTimeout && (
            <div className="mt-2 text-center text-xs text-red-600">
              Image request timed out. Please try again.
            </div>
          )}
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4">
          {isDesktop ? (
            // Desktop: Two-column layout
            <div className="grid grid-cols-2 gap-4">
              {Object.entries(teamByPosition).map(([position, picks]) => (
                <div key={position}>
                  <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-2">{position}</h3>
                  <div className="space-y-2">
                    {picks.map(({ overall, draftedPlayer }) => (
                      <div key={overall} className="bg-white p-2 rounded-lg shadow-sm flex items-center justify-between">
                        <span className="font-medium text-gray-800">{draftedPlayer.longName}</span>
                        <span className="text-xs text-gray-500">Pick #{overall}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            // Mobile: Single-column layout
            <div className="space-y-4">
              {Object.entries(teamByPosition).map(([position, picks]) => (
                <div key={position}>
                  <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-2">{position}</h3>
                  <div className="space-y-2">
                    {picks.map(({ overall, draftedPlayer }) => (
                      <div key={overall} className="bg-white p-2 rounded-lg shadow-sm flex items-center justify-between">
                        <span className="font-medium text-gray-800">{draftedPlayer.longName}</span>
                        <span className="text-xs text-gray-500">Pick #{overall}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="p-4 border-t border-gray-200">
          <button
            onClick={handleLeave}
            className="w-full py-3 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-xl transition-colors"
          >
            Leave Draft
          </button>
        </footer>
      </div>
    );
  }

  // Pre-draft lobby
  if (!isDraftActive && joined) {
    const myTeamColor = roomState.teamColors[name] || defaultTeamColors[roomState.players.indexOf(name) % defaultTeamColors.length];
    
    return (
      <div className="h-screen bg-gradient-to-br from-blue-50 via-white to-emerald-50 flex flex-col">
        {/* Header */}
        <header className="bg-gradient-to-r from-blue-100 to-emerald-100 shadow-sm border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Tv className="w-6 h-6 text-blue-500" />
              <div>
                <h1 className="text-lg font-bold bg-gradient-to-r from-blue-600 to-emerald-600 bg-clip-text text-transparent">
                  DraftBox
                </h1>
                <p className="text-xs text-gray-600 font-medium">
                  Room Code: <span className="font-bold text-blue-700">{code}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowSettings(true)}
                className="p-2 bg-white rounded-full shadow-sm hover:bg-gray-100 transition-colors"
              >
                <Settings className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={handleLeave}
                className="p-2 bg-white rounded-full shadow-sm hover:bg-gray-100 transition-colors"
              >
                <LogOut className="w-5 h-5 text-red-500" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4">
          <div className="space-y-4">
            {/* Player Info */}
            <div 
              className="p-4 rounded-xl shadow-lg text-white"
              style={{ backgroundColor: myTeamColor }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">{name}</h2>
                {isCommissioner && (
                  <div className="flex items-center gap-1 bg-white/20 px-2 py-1 rounded-full text-xs font-semibold">
                    <Star className="w-3 h-3" />
                    Commissioner
                  </div>
                )}
              </div>
              <p className="text-sm opacity-80">You are in the draft lobby.</p>
            </div>

            {/* Player List */}
            <div className="bg-white rounded-xl shadow-md">
              <div className="p-3 border-b border-gray-100">
                <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-500" />
                  General Managers ({roomState.players.length})
                </h3>
              </div>
              <div className="divide-y divide-gray-100">
                {roomState.players.map((player, index) => (
                  <div key={index} className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div 
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: roomState.teamColors[player] || defaultTeamColors[index % defaultTeamColors.length] }}
                      ></div>
                      <span className="font-medium text-gray-700">{player}</span>
                    </div>
                    {player === roomState.commissioner && (
                      <Star className="w-4 h-4 text-yellow-400" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>

        {/* Footer */}
        <footer className="p-4 border-t border-gray-200">
          {canStartDraft && (
            <button
              onClick={handleStartDraft}
              className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl shadow-lg transition-all transform hover:scale-105 flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5" />
              Start Draft
            </button>
          )}
          {!canStartDraft && (
            <div className="text-center text-sm text-gray-500">
              <p>Waiting for the commissioner to start the draft...</p>
              <p className="text-xs mt-1">({roomState.players.length} of minimum 1 player joined)</p>
            </div>
          )}
        </footer>

        {showSettings && (
          <DraftSettings
            settings={draftSettings}
            onUpdateSettings={handleUpdateSettings}
            onClose={() => setShowSettings(false)}
            isCommissioner={isCommissioner}
            players={roomState.players}
          />
        )}
      </div>
    );
  }

  // Draft in progress view
  if (isDraftActive && joined) {
    const myPicks = draftState.picks.filter(p => p.team === name);
    const myTeamColor = roomState.teamColors[name] || defaultTeamColors[roomState.players.indexOf(name) % defaultTeamColors.length];
    const lastTapPlayer = lastTap ? playersData.find(p => p.playerID === lastTap.playerId) : null;

    return (
      <div className="h-screen bg-gray-50 flex flex-col">
        {/* Header */}
        <header 
          className="p-3 shadow-md transition-colors duration-500"
          style={{
            backgroundColor: isMyTurn ? myTeamColor : '#ffffff',
            color: isMyTurn ? '#ffffff' : '#000000'
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div 
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: isMyTurn ? '#ffffff' : myTeamColor }}
              ></div>
              <h1 className="text-lg font-bold">{name}</h1>
            </div>
            <div className="text-center">
              <p className="text-xs font-semibold uppercase tracking-wider">
                {isMyTurn ? "You're on the clock!" : `Up Now: ${draftState.currentPlayer}`}
              </p>
              <p className="text-2xl font-bold">
                {draftSettings.timePerPick > 0 ? `0:${timeLeft.toString().padStart(2, '0')}` : 'No Limit'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold">
                Pick {draftState.currentPick + 1}
              </p>
              <p className="text-xs">
                Round {Math.floor(draftState.currentPick / draftState.draftOrder.length) + 1}
              </p>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-hidden">
          <div className="h-full flex flex-col">
            {/* Tabs */}
            <div className="flex-shrink-0 grid grid-cols-3 bg-gray-100">
              <button
                onClick={() => setActiveTab("players")}
                className={`py-3 text-sm font-bold ${activeTab === "players" ? "bg-blue-500 text-white" : "text-gray-600"}`}
              >
                Players
              </button>
              <button
                onClick={() => setActiveTab("myTeam")}
                className={`py-3 text-sm font-bold ${activeTab === "myTeam" ? "bg-blue-500 text-white" : "text-gray-600"}`}
              >
                My Team ({myPicks.length})
              </button>
              <button
                onClick={() => setActiveTab("allPicks")}
                className={`py-3 text-sm font-bold ${activeTab === "allPicks" ? "bg-blue-500 text-white" : "text-gray-600"}`}
              >
                All Picks
              </button>
            </div>

            {/* Player List */}
            {activeTab === 'players' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Search and Filter */}
                <div className="p-2 bg-white border-b border-gray-200">
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <Search className="w-4 h-4 text-gray-400 absolute top-1/2 left-3 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search players..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-gray-100 rounded-lg pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="relative">
                      <Filter className="w-4 h-4 text-gray-400 absolute top-1/2 left-3 -translate-y-1/2" />
                      <select
                        value={positionFilter}
                        onChange={(e) => setPositionFilter(e.target.value)}
                        className="bg-gray-100 rounded-lg pl-9 pr-3 py-2 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        {positions.map(pos => <option key={pos} value={pos}>{pos}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
                
                {/* Player Table */}
                <div className="flex-1 overflow-y-auto">
                  <table className="min-w-full divide-y divide-gray-100">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Player</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Pos</th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Team</th>
                        <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">ADP</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {filteredPlayers.map(player => (
                        <tr 
                          key={player.playerID} 
                          onClick={() => handlePlayerTap(player)}
                          className={`transition-colors ${
                            isMyTurn ? 'cursor-pointer hover:bg-blue-50' : ''
                          } ${
                            lastTap && lastTap.playerId === player.playerID ? 'bg-green-100' : ''
                          }`}
                        >
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <button onClick={(e) => { e.stopPropagation(); toggleFavorite(player.playerID); }}>
                                <Star className={`w-4 h-4 transition-colors ${favorites.includes(player.playerID) ? 'text-yellow-400 fill-current' : 'text-gray-300'}`} />
                              </button>
                              <div className="text-sm font-medium text-gray-900">{player.longName}</div>
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-500">{player.position}</td>
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-500">{player.team}</td>
                          <td className="px-3 py-3 whitespace-nowrap text-sm text-gray-500 text-right">{player.overallADP}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* My Team */}
            {activeTab === 'myTeam' && (
              <div className="flex-1 overflow-y-auto p-3">
                <div className="space-y-2">
                  {myPicks.sort((a, b) => a.overall - b.overall).map(pick => (
                    <div key={pick.overall} className="bg-white p-3 rounded-lg shadow-sm flex items-center justify-between">
                      <div>
                        <p className="font-bold text-gray-800">{pick.draftedPlayer.longName}</p>
                        <p className="text-xs text-gray-500">{pick.draftedPlayer.position} - {pick.draftedPlayer.team}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-600">Pick {pick.overall}</p>
                        <p className="text-xs text-gray-400">Round {Math.floor((pick.overall - 1) / draftState.draftOrder.length) + 1}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* All Picks */}
            {activeTab === 'allPicks' && (
              <div className="flex-1 overflow-y-auto p-3">
                <div className="space-y-2">
                  {draftState.picks.slice().reverse().map(pick => (
                    <div 
                      key={pick.overall} 
                      className="p-3 rounded-lg shadow-sm flex items-center gap-3"
                      style={{ backgroundColor: `${roomState.teamColors[pick.team] || '#cccccc'}20` }}
                    >
                      <div 
                        className="w-2 h-10 rounded-full"
                        style={{ backgroundColor: roomState.teamColors[pick.team] || '#cccccc' }}
                      ></div>
                      <div className="flex-1">
                        <p className="text-xs text-gray-500">
                          <span className="font-bold">{pick.team}</span> - Pick {pick.overall}
                        </p>
                        <p className="font-bold text-gray-800">{pick.draftedPlayer.longName}</p>
                        <p className="text-xs text-gray-500">{pick.draftedPlayer.position} - {pick.draftedPlayer.team}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>
        
        {/* Double tap to draft banner */}
        {lastTapPlayer && (
          <div className="absolute bottom-0 left-0 right-0 bg-green-500 text-white text-center p-3 animate-pulse">
            Tap again to draft {lastTapPlayer.longName}
          </div>
        )}
      </div>
    );
  }

  // Initial join screen
  return (
    <div className="h-screen bg-gradient-to-br from-blue-100 via-white to-emerald-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-8">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-emerald-600 bg-clip-text text-transparent">
            DraftBox
          </h1>
          <p className="text-gray-500 mt-1">Join a fantasy draft</p>
        </div>

        <div className="space-y-4">
          <input
            type="text"
            placeholder="Your Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-3 bg-gray-100 rounded-xl text-lg text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <input
            type="text"
            placeholder="Room Code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="w-full px-4 py-3 bg-gray-100 rounded-xl text-lg text-center tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="mt-8">
          <button
            onClick={handleJoin}
            disabled={!name || !code}
            className="w-full py-4 bg-blue-500 hover:bg-blue-600 text-white font-bold rounded-xl shadow-lg disabled:bg-gray-300 disabled:shadow-none transition-all transform hover:scale-105 flex items-center justify-center gap-2"
          >
            <LogIn className="w-5 h-5" />
            Join Room
          </button>
        </div>
      </div>
    </div>
  );
}
