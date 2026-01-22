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
    numRounds: 16,
    draftStarted: false,
    timeoutPunishment: 'none'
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

    socket.on("player_timeout", ({ player, punishment }) => {
      // Handle player timeout event from server
      if (punishment === 'mock' && player === name) {
        // If it's this player who timed out with mock punishment, play bad sound
        // We'll broadcast an event to child components or use a callback
        if (window.dispatchEvent) {
          window.dispatchEvent(new CustomEvent('player_timeout', { detail: { punishment } }));
        }
      }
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
              className="flex flex-col items-center gap-1 px-2 py-2 bg-orange-50 hover:bg-orange-100 text-orange-600 text-xs font-medium rounded-lg transition-colors"
            >
              <Link className="w-4 h-4" />
              Link
            </button>
          </div>
          
          {/* Request Image Button when not available */}
          {!draftImage && (
            <button
              onClick={handleRequestDraftImage}
              disabled={imageRequested || !connectionStable}
              className="w-full mt-2 flex items-center justify-center gap-2 px-3 py-2 bg-gray-50 hover:bg-gray-100 disabled:bg-gray-50 text-gray-600 disabled:text-gray-400 text-xs font-medium rounded-lg transition-colors"
            >
              <Camera className="w-3 h-3" />
              {!connectionStable ? 'Connection Issues' : 
               (imageRequested ? 'Requesting...' : 'Request Image')}
            </button>
          )}
        </div>

        {/* Team Roster */}
        <div className="flex-1 overflow-y-auto">
          {Object.keys(teamByPosition).length === 0 ? (
            <div className="text-center py-12">
              <div className="text-4xl mb-3">🏈</div>
              <p className="text-gray-500">No players drafted</p>
            </div>
          ) : isDesktop ? (
            // Desktop: Column Layout with Vertical Stacking
            <div className="p-4">
              <div className="grid grid-cols-2 gap-4 items-start">
                {(() => {
                  // Helper function to render a position box
                  const renderPositionBox = (position) => {
                    const positionPicks = teamByPosition[position] || [];
                    
                    return (
                      <div 
                        key={position} 
                        className="bg-white rounded-lg border border-gray-200 shadow-sm"
                      >
                        {/* Position Header */}
                        <div 
                          className="px-4 py-3 font-bold text-white text-center rounded-t-lg"
                          style={{ backgroundColor: myTeamColor }}
                        >
                          <h3 className="text-lg">{position === 'DST' ? 'Defense' : position}</h3>
                          <p className="text-sm opacity-90">{positionPicks.length} selected</p>
                        </div>

                        {/* Players in this position */}
                        <div className="p-3">
                          {positionPicks.length === 0 ? (
                            <div className="text-center py-2">
                              <div className="text-lg mb-1">-</div>
                              <p className="text-xs text-gray-400">No {position} drafted</p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              {positionPicks
                                .sort((a, b) => a.overall - b.overall)
                                .map(pick => (
                                  <div 
                                    key={pick.overall} 
                                    className="bg-gray-50 rounded-lg p-3"
                                  >
                                    {/* Player Image and Info */}
                                    <div className="flex items-center gap-3 mb-2">
                                      <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-100 flex-shrink-0">
                                        <img
                                          src={pick.draftedPlayer.headshot || "https://a.espncdn.com/i/headshots/nophoto.png"}
                                          alt={pick.draftedPlayer.longName}
                                          className="w-full h-full object-cover"
                                          onError={(e) => {
                                            e.currentTarget.src = "https://a.espncdn.com/i/headshots/nophoto.png";
                                          }}
                                        />
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <h4 className="font-bold text-gray-900 text-sm truncate">
                                          {pick.draftedPlayer.longName}
                                        </h4>
                                        <p className="text-xs text-gray-500">{pick.draftedPlayer.team}</p>
                                      </div>
                                    </div>
                                    
                                    {/* Pick Details */}
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="text-gray-500">Pick #{pick.overall}</span>
                                      <span className="text-gray-500">Round {Math.floor((pick.overall - 1) / draftState.draftOrder.length) + 1}</span>
                                    </div>
                                    <div className="text-xs text-gray-400 mt-1">
                                      ADP: {pick.draftedPlayer.overallADP}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  };

                  // 2-column layout for all screen sizes
                  const columns = [
                    ['WR', 'QB', 'K'],     // Column 1
                    ['RB', 'TE', 'DST']    // Column 2
                  ];

                  return (
                    <>
                      {columns.map((positions, colIndex) => (
                        <div key={colIndex} className="space-y-4">
                          {positions.map(position => (
                            <div key={position} className="mb-4">
                              {renderPositionBox(position)}
                            </div>
                          ))}
                        </div>
                      ))}
                    </>
                  );
                })()}
              </div>
            </div>
          ) : (
            // Mobile: Single Column Layout (original)
            <div className="p-3 space-y-3">
              {Object.entries(teamByPosition)
                .sort(([a], [b]) => {
                  const positionOrder = ['QB', 'RB', 'WR', 'TE', 'K', 'DST'];
                  return positionOrder.indexOf(a) - positionOrder.indexOf(b);
                })
                .map(([position, positionPicks]) => (
                  <div key={position} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                    {/* Position Header */}
                    <div 
                      className="px-3 py-2 font-semibold text-white text-sm flex items-center justify-between"
                      style={{ backgroundColor: myTeamColor }}
                    >
                      <span>{position === 'DST' ? 'Defense' : position}</span>
                      <span className="text-xs opacity-80">{positionPicks.length} picked</span>
                    </div>

                    {/* Players in this position */}
                    <div className="divide-y divide-gray-100">
                      {positionPicks
                        .sort((a, b) => a.overall - b.overall)
                        .map(pick => (
                          <div 
                            key={pick.overall} 
                            className="flex items-center gap-3 p-3 hover:bg-gray-50 transition-colors"
                          >
                            {/* Player Image */}
                            <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-100 flex-shrink-0">
                              <img
                                src={pick.draftedPlayer.headshot || "https://a.espncdn.com/i/headshots/nophoto.png"}
                                alt={pick.draftedPlayer.longName}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.src = "https://a.espncdn.com/i/headshots/nophoto.png";
                                }}
                              />
                            </div>

                            {/* Player Info */}
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold text-gray-900 text-sm truncate">
                                {pick.draftedPlayer.longName}
                              </h4>
                              <div className="flex items-center gap-2 text-xs text-gray-500">
                                <span>{pick.draftedPlayer.team}</span>
                                <span>ADP {pick.draftedPlayer.overallADP}</span>
                              </div>
                            </div>

                            {/* Pick Number */}
                            <div className="text-right flex-shrink-0">
                              <div 
                                className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs"
                                style={{ backgroundColor: myTeamColor }}
                              >
                                {pick.overall}
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="bg-white border-t border-gray-100 p-3">
          <button
            onClick={handleLeave}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-emerald-500 hover:from-blue-600 hover:to-emerald-600 text-white font-medium rounded-lg shadow-md hover:shadow-lg transition-all duration-300"
          >
            <LogOut className="w-4 h-4" />
            Leave Room
          </button>
        </div>
      </div>
    );
  }

  // Draft interface when draft is active
  if (isDraftActive && joined) {
    // Determine background color based on turn status
    const myTeamColor = roomState.teamColors[name] || defaultTeamColors[roomState.players.indexOf(name) % defaultTeamColors.length];
    let screenBg = "bg-gray-50"; // Default: not my turn
    
    if (isMyTurn) {
      screenBg = ""; // Will use inline style
    } else if (isMyNext) {
      screenBg = "bg-yellow-50";
    }

    // Detect if desktop (for responsive layout)
    const isDesktop = window.innerWidth >= 768;

    return (
      <div 
        className={`h-screen flex flex-col ${screenBg}`}
        style={isMyTurn ? { backgroundColor: `${myTeamColor}20` } : {}}
      >
        {/* Header */}
        <header className="bg-gradient-to-r from-blue-100 to-emerald-100 shadow-sm border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-gray-900">DraftBox</h1>
              <p className="text-xs text-gray-500">
                Round {Math.floor(draftState.currentPick / draftState.draftOrder.length) + 1} • Pick {draftState.currentPick + 1}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-gray-700">{name}</p>
              <p className="text-xs text-gray-500">
                {isMyTurn ? (
                  <span className="text-green-600 font-bold">🎯 YOUR TURN</span>
                ) : (
                  <span>{draftState.currentPlayer}'s turn</span>
                )}
              </p>
            </div>
          </div>
        </header>

        {/* Tab Navigation */}
        <div className="bg-gradient-to-r from-blue-50 to-emerald-50 border-b border-gray-200">
          <div className="flex">
            <button
              onClick={() => setActiveTab("players")}
              className={`flex-1 py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "players"
                  ? "border-blue-500 text-blue-600 bg-blue-50"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Users className="w-4 h-4" />
                Players ({filteredPlayers.length})
              </div>
            </button>
            <button
              onClick={() => setActiveTab("roster")}
              className={`flex-1 py-3 px-4 text-sm font-medium border-b-2 transition-colors ${
                activeTab === "roster"
                  ? "border-blue-500 text-blue-600 bg-blue-50"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <UserCheck className="w-4 h-4" />
                My Team ({myDraftedPlayers.length})
              </div>
            </button>
          </div>
        </div>

        {/* Page Content */}
        <div className="flex-1 overflow-hidden">
          {activeTab === "players" ? (
            // Players Page
            <div className="h-full flex flex-col">
              {/* Search and Filter */}
              <div className="bg-white border-b border-gray-200 p-4 space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search players..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-gray-500" />
                  <select
                    value={positionFilter}
                    onChange={(e) => setPositionFilter(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  >
                    {positions.map(pos => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Players List */}
              <div className="flex-1 overflow-y-auto p-4">
                {isMyTurn && (
                  <div className="bg-white/70 border border-gray-300/50 rounded-lg p-3 mb-4">
                    <p className="text-sm text-gray-800 text-center font-medium">
                      🎯 Double-tap a player to draft them
                    </p>
                  </div>
                )}
                {isMyNext && !isMyTurn && (
                  <div className="bg-white/70 border border-gray-300/50 rounded-lg p-3 mb-4">
                    <p className="text-sm text-gray-800 text-center font-medium">
                      ⏳ You're up next! Get ready to pick
                    </p>
                  </div>
                )}
{isDesktop ? (
                  // Desktop: Multi-column Grid Layout
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredPlayers.map((player) => {
                      const isFavorited = favorites.includes(player.playerID);
                      const isPrimed = lastTap && lastTap.playerId === player.playerID;
                      
                      return (
                        <div
                          key={player.playerID}
                          className={`bg-white rounded-lg p-3 border border-gray-200 shadow-sm relative transition-all duration-200 ${
                            isMyTurn ? "hover:bg-blue-50 hover:border-blue-300 cursor-pointer" : ""
                          } ${isFavorited ? "ring-2 ring-yellow-400" : ""} ${
                            isPrimed ? "ring-2 ring-green-400 bg-green-50" : ""
                          }`}
                          onClick={() => handlePlayerTap(player)}
                        >
                          {/* Star button */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(player.playerID);
                            }}
                            className="absolute top-2 right-2 p-1 rounded-full hover:bg-gray-100 transition-colors"
                          >
                            <Star 
                              className={`w-4 h-4 ${
                                isFavorited 
                                  ? "fill-yellow-400 text-yellow-400" 
                                  : "text-gray-400 hover:text-yellow-400"
                              }`} 
                            />
                          </button>
                          
                          {/* Player Content */}
                          <div className="space-y-2">
                            {/* Player Image */}
                            <div className="flex justify-center">
                              <img
                                src={player.headshot || "/default-headshot.png"}
                                alt={player.longName}
                                className="w-16 h-16 rounded-full object-cover bg-gray-100"
                                onError={(e) => {
                                  e.target.src = "/default-headshot.png";
                                }}
                              />
                            </div>
                            
                            {/* Player Info */}
                            <div className="text-center">
                              <h3 className={`font-bold text-sm truncate ${isFavorited ? "text-yellow-700" : "text-gray-900"}`}>
                                {player.longName}
                              </h3>
                              <p className="text-xs text-gray-600">
                                {player.position} {player.team}
                              </p>
                              <p className="text-xs text-gray-500 mt-1">
                                ADP {player.overallADP}
                              </p>
                              {isPrimed && isMyTurn && (
                                <p className="text-xs text-green-600 font-medium mt-1">
                                  Tap again to draft
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  // Mobile: Single Column Layout (original)
                  <div className="space-y-2">
                    {filteredPlayers.map((player) => {
                      const isFavorited = favorites.includes(player.playerID);
                      const isPrimed = lastTap && lastTap.playerId === player.playerID;
                      
                      return (
                        <div
                          key={player.playerID}
                          className={`bg-white rounded-lg p-3 border border-gray-200 shadow-sm relative transition-all duration-200 ${
                            isMyTurn ? "hover:bg-blue-50 hover:border-blue-300 cursor-pointer" : ""
                          } ${isFavorited ? "ring-2 ring-yellow-400" : ""} ${
                            isPrimed ? "ring-2 ring-green-400 bg-green-50" : ""
                          }`}
                          onClick={() => handlePlayerTap(player)}
                        >
                          {/* Star button */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(player.playerID);
                            }}
                            className="absolute top-2 right-2 p-1 rounded-full hover:bg-gray-100 transition-colors"
                          >
                            <Star 
                              className={`w-5 h-5 ${
                                isFavorited 
                                  ? "fill-yellow-400 text-yellow-400" 
                                  : "text-gray-400 hover:text-yellow-400"
                              }`} 
                            />
                          </button>
                          
                          <div className="flex items-center gap-3">
                            <img
                              src={player.headshot || "/default-headshot.png"}
                              alt={player.longName}
                              className="w-12 h-12 rounded-full object-cover bg-gray-100"
                              onError={(e) => {
                                e.target.src = "/default-headshot.png";
                              }}
                            />
                            <div className="flex-1">
                              <div className="flex items-center justify-between pr-6">
                                <h3 className={`font-bold ${isFavorited ? "text-yellow-700" : "text-gray-900"}`}>
                                  {player.longName}
                                </h3>
                                <span className="text-xs text-gray-500">ADP {player.overallADP}</span>
                              </div>
                              <p className="text-sm text-gray-600">
                                {player.position} {player.team}
                              </p>
                              {isPrimed && isMyTurn && (
                                <p className="text-xs text-green-600 font-medium mt-1">
                                  Tap again to draft
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Turn Status */}
              {!isMyTurn && (
                <div className="bg-yellow-50 border-t border-yellow-200 p-4">
                  <div className="text-center">
                    <p className="text-sm font-medium text-yellow-800">
                      Waiting for {draftState.currentPlayer} to pick...
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            // My Team Page
            <div className="h-full flex flex-col">
              <div className="flex-1 overflow-y-auto p-4">
                {myDraftedPlayers.length === 0 ? (
                  <div className="text-center py-8">
                    <UserCheck className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500 font-medium">No players drafted yet</p>
                    <p className="text-sm text-gray-400">Your picks will appear here</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myDraftedPlayers.map((pick, index) => (
                      <div key={index} className="bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
                        <div className="flex items-center gap-3">
                          <img
                            src={pick.draftedPlayer.headshot || "/default-headshot.png"}
                            alt={pick.draftedPlayer.longName}
                            className="w-14 h-14 rounded-full object-cover bg-gray-100"
                            onError={(e) => {
                              e.target.src = "/default-headshot.png";
                            }}
                          />
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <h3 className="font-bold text-gray-900">{pick.draftedPlayer.longName}</h3>
                              <span className="text-xs font-bold text-blue-600">#{pick.overall}</span>
                            </div>
                            <p className="text-sm text-gray-600">
                              {pick.draftedPlayer.position} {pick.draftedPlayer.team}
                            </p>
                            <p className="text-xs text-gray-500">
                              Round {Math.floor((pick.overall - 1) / draftState.draftOrder.length) + 1} • ADP {pick.draftedPlayer.overallADP}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              {/* Roster Summary */}
              <div className="bg-white border-t border-gray-200 p-4">
                <div className="text-center">
                  <p className="text-sm font-medium text-gray-700">
                    {myDraftedPlayers.length} of {draftSettings.numRounds} picks made
                  </p>
                  <div className="mt-2 bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${(myDraftedPlayers.length / draftSettings.numRounds) * 100}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Original join interface when draft is not active
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-emerald-50 flex flex-col">
      {/* Header with Title */}
      <header className="flex-shrink-0 p-6 pb-4 bg-gradient-to-r from-blue-100 to-emerald-100">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Tv className="w-8 h-8 text-blue-500" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-emerald-600 bg-clip-text text-transparent">
                DraftBox
              </h1>
              <p className="text-sm text-gray-600 font-medium">
                Join a live draft room
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Join Form Card */}
      <main className="flex-1 flex items-center justify-center px-6 pb-12">
        <div className="bg-white border border-gray-200 rounded-3xl shadow-2xl max-w-md w-full p-8 space-y-6 text-center">
          <h2 className="text-2xl font-extrabold text-blue-600">
            Join a Draft Room
          </h2>

          {!joined ? (
            <div className="space-y-4">
              {!urlCode && (
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Room code"
                  maxLength="4"
                  className="w-full px-4 py-3 border rounded-xl text-center text-lg font-bold tracking-widest uppercase border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              )}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full px-4 py-3 border rounded-xl text-center text-base border-gray-300 focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              <button
                onClick={handleJoin}
                disabled={!code || !name}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-500 to-emerald-500 hover:from-blue-600 hover:to-emerald-600 text-white font-bold rounded-xl shadow-md hover:shadow-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <LogIn className="w-5 h-5" />
                Join Room
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-lg font-medium text-gray-700">
                Joined as <span className="font-bold text-blue-600">{name}</span>
              </p>
              
              <p className="text-sm text-gray-500">
                Room Code: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{code}</span>
              </p>

              {/* Room Info */}
              <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Players in room:</span>
                  <span className="font-bold text-blue-600">{roomState.players.length}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Draft settings:</span>
                  <span className="font-bold text-gray-800">
                    {draftSettings.timePerPick === 0 ? 'No limit' : `${draftSettings.timePerPick}s`} • {draftSettings.numRounds} rounds
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Your pick position:</span>
                  <span className="font-bold text-blue-600">
                    #{(() => {
                      if (draftSettings.draftOrder === 'manual' && draftSettings.manualDraftOrder) {
                        const manualIndex = draftSettings.manualDraftOrder.indexOf(name);
                        return manualIndex !== -1 ? manualIndex + 1 : "?";
                      } else if (draftSettings.draftOrder === 'random') {
                        return "?";
                      } else {
                        // Default to join order
                        const joinIndex = roomState.players.indexOf(name);
                        return joinIndex !== -1 ? joinIndex + 1 : "?";
                      }
                    })()}
                  </span>
                </div>
              </div>

              {/* Team Color Selector */}
              <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Your team color:</span>
                  <div 
                    className="w-6 h-6 rounded-full border-2 border-gray-300"
                    style={{ backgroundColor: roomState.teamColors[name] || defaultTeamColors[roomState.players.indexOf(name) % defaultTeamColors.length] }}
                  />
                </div>
                <div className="flex flex-wrap gap-2 justify-center">
                  {defaultTeamColors.map((color, colorIdx) => (
                    <button
                      key={colorIdx}
                      onClick={() => handleTeamColorChange(name, color)}
                      className={`w-8 h-8 rounded-full border-2 transition-all duration-200 hover:scale-110 ${
                        (roomState.teamColors[name] || defaultTeamColors[roomState.players.indexOf(name) % defaultTeamColors.length]) === color 
                          ? 'border-gray-800 scale-110' 
                          : 'border-gray-300'
                      }`}
                      style={{ backgroundColor: color }}
                      title={`Select team color`}
                    />
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                {canStartDraft && (
                  <button
                    onClick={handleStartDraft}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-green-500 hover:bg-green-600 text-white font-bold rounded-xl shadow-md hover:shadow-xl transition-all duration-300"
                  >
                    <Play className="w-5 h-5" />
                    Start Draft
                  </button>
                )}

                {isCommissioner && (
                  <button
                    onClick={() => setShowSettings(true)}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-purple-500 hover:bg-purple-600 text-white font-bold rounded-xl shadow-md hover:shadow-xl transition-all duration-300"
                  >
                    <Settings className="w-5 h-5" />
                    Draft Settings
                  </button>
                )}
                
                <button
                  onClick={handleLeave}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white font-bold rounded-xl shadow-md hover:shadow-xl transition-all duration-300"
                >
                  <LogOut className="w-5 h-5" />
                  Leave Room
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Settings Modal */}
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
