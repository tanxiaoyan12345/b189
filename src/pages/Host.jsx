import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { Users, Tv, Power, PartyPopper, Crown, Clock, Shuffle, RotateCcw } from "lucide-react";
import DraftBoard from "../components/DraftBoard";
import DraftCompleted from "../components/DraftCompleted";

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

const QRCodeDisplay = ({ code, size = 120 }) => {
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(window.location.origin + '/join/' + code)}`;

  return (
    <div className="relative group">
      <img
        src={qrUrl}
        alt={`QR Code for room ${code}`}
        className="rounded-lg shadow-md bg-white p-2 group-hover:scale-105 transition-transform duration-300"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-emerald-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
    </div>
  );
};

export default function Host() {
  const [roomCode, setRoomCode] = useState(() => localStorage.getItem("roomCode"));
  const [players, setPlayers] = useState([]);
  const [commissioner, setCommissioner] = useState(null);
  const [draftSettings, setDraftSettings] = useState({
    timePerPick: 90,
    draftOrder: 'random',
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
  const [teamColors, setTeamColors] = useState({});
  const [isBlinking, setIsBlinking] = useState(false);
  const [lastPickTimestamp, setLastPickTimestamp] = useState(Date.now());

  const handleEndDraft = () => {
    if (roomCode) {
      socket.emit("end_draft", { code: roomCode });
    }
    localStorage.removeItem("roomCode");
    setRoomCode(null);
    setPlayers([]);
    setCommissioner(null);
  };

  const handleUpdateDraftSettings = (newSettings) => {
    if (roomCode) {
      socket.emit("update_settings", { code: roomCode, settings: newSettings });
    }
  };

  // Autodraft timer
  useEffect(() => {
    if (draftState.started && !draftState.finished && draftSettings.timePerPick > 0 && draftSettings.punishment === 'autodraft') {
      const timeSinceLastPick = Date.now() - lastPickTimestamp;
      const timeRemaining = (draftSettings.timePerPick * 1000) - timeSinceLastPick;

      if (timeRemaining <= 0) {
        // Time's up, autodraft
        socket.emit("draft_pick", { code: roomCode, player: null });
        setLastPickTimestamp(Date.now()); // Reset timestamp
      } else {
        const timer = setTimeout(() => {
          // Time's up, autodraft
          socket.emit("draft_pick", { code: roomCode, player: null });
          setLastPickTimestamp(Date.now()); // Reset timestamp
        }, timeRemaining);
        return () => clearTimeout(timer);
      }
    }
  }, [draftState, draftSettings, lastPickTimestamp, roomCode]);

  // Update timestamp on new pick
  useEffect(() => {
    if (draftState.picks.length > 0) {
      setLastPickTimestamp(Date.now());
    }
  }, [draftState.picks.length]);


  const handleImageGenerated = (imageDataUrl) => {
    if (!imageDataUrl) {
      console.warn('Image generation failed, skipping socket emission');
      return;
    }
    
    // Send the image to all clients via socket
    if (roomCode) {
      try {
        socket.emit("draft_image_generated", { code: roomCode, imageData: imageDataUrl });
      } catch (error) {
        console.error('Failed to emit image to clients:', error);
      }
    } else {
      console.warn('No room code available for image emission');
    }
  };

  useEffect(() => {
    if (roomCode) {
      setIsBlinking(true);
      const timer = setTimeout(() => setIsBlinking(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [roomCode]);

  useEffect(() => {
    socket.off("room_created");
    socket.off("room_state");

    if (roomCode) {
      socket.emit("rejoin_room", { code: roomCode, isHost: true });
    } else {
      socket.emit("create_room");
    }

    socket.on("room_created", ({ code }) => {
      localStorage.setItem("roomCode", code);
      setRoomCode(code);
    });

    socket.on("room_state", ({ players, commissioner, draftSettings, draftState, teamColors }) => {
      setPlayers(players || []);
      setCommissioner(commissioner);
      setDraftSettings(draftSettings || {
        timePerPick: 90,
        draftOrder: 'random',
        numRounds: 16,
        draftStarted: false
      });
      setDraftState(draftState || {
        started: false,
        finished: false,
        currentPick: 0,
        draftOrder: [],
        picks: [],
        currentPlayer: null
      });
      setTeamColors(teamColors || {});
    });

    socket.on("image_request", ({ requesterName }) => {
      // Always try to dispatch the event - the DraftCompleted component will only be mounted if draft is completed
      window.dispatchEvent(new CustomEvent('generateDraftImage', { detail: { requesterName } }));
    });

    return () => {
      socket.off("room_created");
      socket.off("room_state");
      socket.off("image_request");
    };
  }, [roomCode]);

  const isDraftActive = draftState.started && !draftState.finished;
  const isDraftCompleted = draftState.started && draftState.finished;

  if (isDraftActive) {
    // Full-screen draft board when draft is active
    return (
      <div className="h-screen bg-gray-50">
        <DraftBoard 
          draftState={draftState}
          draftSettings={draftSettings}
          players={players}
          teamColors={teamColors}
        />
      </div>
    );
  }

  if (isDraftCompleted) {
    // Full-screen draft completed view
    return (
      <DraftCompleted 
        draftState={draftState}
        draftSettings={draftSettings}
        players={players}
        teamColors={teamColors}
        onEndDraft={handleEndDraft}
        onImageGenerated={handleImageGenerated}
      />
    );
  }

  // Pre-draft lobby interface
  return (
    <div className="h-screen bg-gradient-to-br from-blue-50 via-white to-emerald-50 flex flex-col">
      <div className="flex-shrink-0 p-6 pb-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Tv className="w-8 h-8 text-blue-500" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-blue-600 bg-clip-text text-transparent">DraftBox</h1>
              <p className="text-sm text-gray-600 font-medium">
                  Your draft is <span className="text-emerald-600 font-bold">READY</span>
              </p>
              </div>
            </div>
            
            {/* Draft Settings Display */}
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 shadow-sm border border-gray-200">
                <Clock className="w-4 h-4 text-blue-500" />
                <span className="font-medium text-gray-700">{draftSettings.timePerPick === 0 ? 'No limit' : `${draftSettings.timePerPick}s`} per pick</span>
              </div>
              <div className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 shadow-sm border border-gray-200">
                <Shuffle className="w-4 h-4 text-emerald-500" />
                <span className="font-medium text-gray-700 capitalize">{draftSettings.draftOrder} order</span>
              </div>
              <div className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 shadow-sm border border-gray-200">
                <RotateCcw className="w-4 h-4 text-purple-500" />
                <span className="font-medium text-gray-700">{draftSettings.numRounds} rounds</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 px-6 pb-6 overflow-hidden">
        <div className="max-w-7xl mx-auto h-full flex gap-6">

          <div className="flex-1 flex flex-col">
            {/* Show Player Lobby when draft hasn't started */}
            <div className="flex-shrink-0 bg-gradient-to-r from-blue-100 to-emerald-100 rounded-t-2xl px-6 py-3 border-2 border-b-0 border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Users className="w-6 h-6 text-blue-600" />
                    {players.length > 0 && (
                      <div className="absolute -top-2 -right-2 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center">
                        <span className="text-xs text-white font-bold">{players.length}</span>
                      </div>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">General Managers</h2>
                </div>
                    <div className="flex items-center gap-3">
                      {commissioner && (
                        <div className="flex items-center gap-2 bg-gradient-to-r from-yellow-400 to-orange-400 text-white px-3 py-1 rounded-full text-sm font-bold">
                          <Crown className="w-4 h-4" />
                          {commissioner} is Commissioner
                        </div>
                      )}
                  <span className="bg-gradient-to-r from-blue-500 to-emerald-500 text-white px-3 py-1 rounded-full text-sm font-bold">
                    {players.length} {players.length === 1 ? 'Player' : 'Players'} Ready
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 bg-white rounded-b-2xl border-2 border-t-0 border-gray-200 shadow-xl overflow-hidden">
              <div className="h-full p-6">
                {players.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center">
                    <div className="animate-bounce mb-4">
                      <PartyPopper className="w-16 h-16 text-gray-400" />
                    </div>
                    <p className="text-2xl text-gray-500 font-bold mb-2">Waiting for the party to start...</p>
                    <p className="text-gray-400 text-lg">
                          First player to join becomes the commissioner
                    </p>
                    {roomCode && (
                      <div className="mt-4 text-center">
                        <p className="text-gray-500 mb-2">Share the room code or scan the QR code</p>
                        <div className="text-gray-400 text-sm">
                          Join URL: <span className="font-mono bg-gray-100 px-2 py-1 rounded">{window.location.origin}/join/{roomCode}</span>
                        </div>
                      </div>
                    )}
                    <div className="mt-6 flex gap-2">
                      <div className="w-3 h-3 bg-blue-400 rounded-full animate-pulse"></div>
                      <div className="w-3 h-3 bg-emerald-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                      <div className="w-3 h-3 bg-cyan-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }}></div>
                    </div>
                  </div>
                ) : (
                  <div className="h-full">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 h-full auto-rows-max">
                      {players.map((name, idx) => {
                        // Calculate pick number based on draft order
                        let pickNumber = "?";
                        if (draftSettings.draftOrder === 'manual' && draftSettings.manualDraftOrder) {
                          const manualIndex = draftSettings.manualDraftOrder.indexOf(name);
                          if (manualIndex !== -1) {
                            pickNumber = manualIndex + 1;
                          }
                        } else if (draftSettings.draftOrder === 'random') {
                          pickNumber = "?";
                        } else {
                          // Default to join order
                          pickNumber = idx + 1;
                        }

                        const currentTeamColor = teamColors[name] || defaultTeamColors[idx % defaultTeamColors.length];
                        
                        return (
                          <div
                            key={idx}
                            className="bg-gradient-to-br from-white to-gray-50 border-2 border-gray-200 rounded-2xl p-4 hover:shadow-lg transition-all duration-300 group h-fit"
                          >
                            <div className="flex flex-col items-center text-center gap-3">
                              <div 
                                className="w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-xl shadow-lg relative"
                                style={{ backgroundColor: currentTeamColor }}
                              >
                                {name.charAt(0).toUpperCase()}
                                {name === commissioner && (
                                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-gradient-to-r from-yellow-400 to-orange-400 rounded-full flex items-center justify-center">
                                    <Crown className="w-3 h-3 text-white" />
                                  </div>
                                )}
                              </div>
                              
                              <div>
                                <p className="font-bold text-gray-900 text-lg group-hover:text-blue-600 transition-colors truncate">
                                  {name}
                                  {name === commissioner && (
                                    <span className="text-xs text-orange-500 ml-1">👑</span>
                                  )}
                                </p>
                                <div className="flex items-center justify-center gap-2 mt-1">
                                  <span className="text-sm text-gray-600">Pick</span>
                                  <span 
                                    className="text-white px-2 py-1 rounded-full text-xs font-bold"
                                    style={{ backgroundColor: currentTeamColor }}
                                  >
                                    #{pickNumber}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* QR Code Sidebar */}
          {roomCode && (
            <div className="flex-shrink-0" style={{ width: '25%' }}>
              <div className="h-full flex flex-col">
                <div className={`bg-gradient-to-r from-blue-100 to-emerald-100 rounded-2xl p-6 border-2 border-dashed border-blue-300 ${isBlinking ? 'animate-pulse' : ''} mb-6`}>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-2 mb-3">
                      <p className="text-lg text-gray-700 font-bold">ROOM CODE</p>
                    </div>
                    <div className="bg-white rounded-xl px-6 py-4 shadow-lg border border-blue-200 mb-4">
                      <span className="text-3xl font-black text-transparent bg-emerald-600 bg-clip-text tracking-wider">
                        {roomCode}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Always show QR */}
                <div className="bg-white rounded-2xl p-6 shadow-xl border-2 border-gray-200 flex-1 flex flex-col items-center justify-center">
                  <div className="flex flex-col items-center gap-4">
                    <QRCodeDisplay code={roomCode} size={160} />
                    <div className="text-center">
                      <p className="text-sm text-gray-600 font-bold mb-1">Scan to Join</p>
                      <p className="text-xs text-gray-500">Open camera app and scan</p>
                    </div>
                  </div>
                  <div className="text-gray-400 text-sm text-center mt-5">
                  <span className="font-mono bg-gray-100 px-2 py-1 rounded">{window.location.origin}/join/{roomCode}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* End Draft Button */}
      {roomCode && (
        <div className="flex-shrink-0 px-6 pb-6">
          <div className="max-w-7xl mx-auto text-center">
            <button
              onClick={handleEndDraft}
              className="group inline-flex items-center gap-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white px-6 py-3 rounded-xl font-bold text-lg shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 focus:outline-none focus:ring-4 focus:ring-red-300"
            >
              <Power className="w-5 h-5 group-hover:animate-spin" />
              End Draft
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
