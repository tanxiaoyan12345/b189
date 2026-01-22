import { Trophy, Clock, Users, ArrowRight, ArrowLeft, Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import PlayerSticker from "./PlayerSticker";
import SplashScreen from "./SplashScreen";
import chimeSound from "../assets/chime.mp3";
// Import bad sound files
import failSound1 from "../assets/bad/Fail Sound Effect.mp3";
import failSound2 from "../assets/bad/Fail! (sound effect).mp3";
import failSound3 from "../assets/bad/How many times do we have to teach you this lesson old man green screen.mp3";
import failSound4 from "../assets/bad/Oh Brother, this guy stinks!.mp3";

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

const DraftBoard = ({ draftState, draftSettings, players, teamColors = {} }) => {
  const { draftOrder, picks, currentPick, currentPlayer, started, finished } = draftState;
  const { numRounds, timePerPick } = draftSettings;
  const scrollContainerRef = useRef(null);
  const currentPickRef = useRef(null);
  const [timeLeft, setTimeLeft] = useState(timePerPick === 0 ? 0 : (timePerPick || 90));
  const [isTimerPaused, setIsTimerPaused] = useState(false);
  const [splashData, setSplashData] = useState(null);
  const [showSplash, setShowSplash] = useState(false);
  const [lastPickCount, setLastPickCount] = useState(0);
  const audioRef = useRef(null);
  const badAudioRef = useRef(null);

  // Initialize audio
  useEffect(() => {
    audioRef.current = new Audio(chimeSound);
    audioRef.current.preload = 'auto';
    
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  // Function to play random bad sound
  const playRandomBadSound = () => {
    const badSounds = [failSound1, failSound2, failSound3, failSound4];
    const randomSound = badSounds[Math.floor(Math.random() * badSounds.length)];
    
    if (badAudioRef.current) {
      // Stop any currently playing bad sound
      badAudioRef.current.pause();
    }
    
    badAudioRef.current = new Audio(randomSound);
    badAudioRef.current.preload = 'auto';
    badAudioRef.current.play().catch(console.error);
  };

  // Listen for player timeout events from server
  useEffect(() => {
    const handlePlayerTimeout = (event) => {
      if (event.detail && event.detail.punishment === 'mock') {
        playRandomBadSound();
      }
    };

    window.addEventListener('player_timeout', handlePlayerTimeout);

    return () => {
      window.removeEventListener('player_timeout', handlePlayerTimeout);
    };
  }, [playRandomBadSound]);

  // Detect new picks and show splash screen
  useEffect(() => {
    // Only trigger splash if we have a previous pick count (meaning we've initialized)
    // OR if this is the first pick after starting with 0 picks
    if (picks.length > lastPickCount && (lastPickCount > 0 || (lastPickCount === 0 && picks.length === 1))) {
      // A new pick was made
      const latestPick = picks[picks.length - 1];
      const teamColor = teamColors[latestPick.team];
      
      // Play chime sound
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(console.error);
      }
      
      // Show splash screen
      setSplashData(latestPick);
      setShowSplash(true);
      setIsTimerPaused(true);
    }
    
    setLastPickCount(picks.length);
  }, [picks.length, lastPickCount, teamColors]);

  // Handle splash screen completion
  const handleSplashComplete = () => {
    setShowSplash(false);
    setSplashData(null);
    setIsTimerPaused(false);
  };

  // Auto-scroll to current pick
  useEffect(() => {
    if (currentPickRef.current && scrollContainerRef.current && started && !finished) {
      const container = scrollContainerRef.current;
      const currentElement = currentPickRef.current;
      
      // Get current scroll position and container dimensions
      const containerHeight = container.clientHeight;
      const scrollTop = container.scrollTop;
      const elementTop = currentElement.offsetTop;
      const elementHeight = currentElement.offsetHeight;
      
      // Calculate the bottom position of the current element
      const elementBottom = elementTop + elementHeight;
      
      // Calculate row height (each pick is min-h-[80px] plus spacing)
      const rowHeight = elementHeight + 12; // 12px is the space-y-3 gap between rows
      
      // Calculate the visible bottom area (accounting for padding and one full row)
      const visibleBottom = scrollTop + containerHeight - 50 - rowHeight; // Wait for another row
      
      // Only scroll if the current pick is at or near the bottom of the visible area
      if (elementBottom > visibleBottom) {
        // Scroll just enough to bring the element into view with some padding
        const newScrollTop = elementTop - containerHeight + elementHeight + 100;
        
        container.scrollTo({
          top: Math.max(0, newScrollTop),
          behavior: 'smooth'
        });
      }
    }
  }, [currentPick, started, finished]);

  // State for mock punishment interval
  const [mockIntervalId, setMockIntervalId] = useState(null);
  
  // Clear mock interval when current player changes or draft finishes
  useEffect(() => {
    if (mockIntervalId) {
      clearInterval(mockIntervalId);
      setMockIntervalId(null);
    }
  }, [currentPlayer, finished]); // Clear interval when current player changes or draft finishes

  // Cleanup mock interval on unmount
  useEffect(() => {
    return () => {
      if (mockIntervalId) {
        clearInterval(mockIntervalId);
      }
    };
  }, []);

  // Countdown timer effect - modified to pause during splash screen
  useEffect(() => {
    if (started && !finished && currentPlayer && !isTimerPaused && timePerPick > 0) {
      setTimeLeft(timePerPick);
      const timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            // Timer ran out - apply punishment based on settings
            const timeoutPunishment = draftSettings.timeoutPunishment || 'none';
            
            if (timeoutPunishment === 'none') {
              return timePerPick; // Reset without penalty
            } else if (timeoutPunishment === 'autodraft') {
              // Play bad sound and auto-draft (this would be handled by server)
              playRandomBadSound();
              return timePerPick; // Reset after playing sound
            } else if (timeoutPunishment === 'mock') {
              // Start playing bad sound every 10 seconds until pick is made
              if (!mockIntervalId) {
                const interval = setInterval(() => {
                  playRandomBadSound();
                }, 10000); // Every 10 seconds
                setMockIntervalId(interval);
              }
              playRandomBadSound(); // Play immediately when timer runs out
              return timePerPick; // Reset timer but keep playing sounds every 10s
            }
            return timePerPick; // Default behavior
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timer);
    } else if (timePerPick === 0) {
      setTimeLeft(0); // Set to 0 for no limit
    }
  }, [currentPick, started, finished, currentPlayer, timePerPick, isTimerPaused, draftSettings.timeoutPunishment, playRandomBadSound, mockIntervalId]);

  // Create a grid structure with proper visual snake draft pattern
  const createDraftGrid = () => {
    const grid = [];
    for (let round = 1; round <= numRounds; round++) {
      // Create an array to hold picks for each team position
      const roundPicks = new Array(draftOrder.length).fill(null);
      
      // Determine the picking order for this round
      for (let pickIndex = 0; pickIndex < draftOrder.length; pickIndex++) {
        let team, pickNumber;
        
        if (round % 2 === 1) {
          // Odd rounds: left to right (normal order)
          team = draftOrder[pickIndex];
          pickNumber = (round - 1) * draftOrder.length + pickIndex + 1;
        } else {
          // Even rounds: right to left (snake draft)
          team = draftOrder[draftOrder.length - 1 - pickIndex];
          pickNumber = (round - 1) * draftOrder.length + pickIndex + 1;
        }
        
        // Find the pick for this spot
        const pick = picks.find(p => p.overall === pickNumber);
        
        // Place the pick in the correct column for this team
        const teamColumnIndex = draftOrder.indexOf(team);
        roundPicks[teamColumnIndex] = {
          round,
          team,
          pickNumber,
          pick,
          isCurrent: started && !finished && currentPick === pickNumber - 1,
          isNext: started && !finished && currentPick === pickNumber - 2
        };
      }
      
      grid.push(roundPicks);
    }
    return grid;
  };

  const grid = createDraftGrid();

  if (!started) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-xl text-gray-500 font-bold">Draft Not Started</p>
          <p className="text-gray-400">Commissioner can start the draft from their phone</p>
        </div>
      </div>
    );
  }

  // Get current player's team color
  const currentPlayerColor = currentPlayer ? (teamColors[currentPlayer] || defaultTeamColors[0]) : null;

  return (
    <div 
      className="overflow-hidden h-full flex flex-col transition-all duration-1000"
      style={{
        backgroundColor: currentPlayerColor 
          ? `${currentPlayerColor}15` // More obvious 15% opacity tint
          : '#ffffff'
      }}
    >
      {/* Team Headers - Clean Badge Style */}
      <div 
        className="flex items-center gap-2 sticky top-0 bg-gradient-to-r from-blue-100 to-emerald-100 z-10 py-3 px-6 border-b transition-all duration-1000"
        style={{
          borderBottomColor: currentPlayerColor || '#e5e7eb',
          borderBottomWidth: currentPlayerColor ? '4px' : '1px',
        }}
      >
        {/* Empty space to align with round labels */}
        <div className="flex-shrink-0 w-12"></div>
        
        {/* Team Headers */}
        <div className="flex-1 flex gap-2">
          {draftOrder.map((team, index) => (
            <div key={index} className="flex-1 text-center">
              <div 
                className="bg-gray-200 text-gray-700 px-4 py-3 font-bold text-base rounded-lg shadow-sm border-4 flex items-center justify-center gap-2"
                style={{ 
                  borderColor: teamColors[team] || defaultTeamColors[index % defaultTeamColors.length]
                }}
              >
                <div 
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: teamColors[team] || defaultTeamColors[index % defaultTeamColors.length] }}
                />
                {team}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Draft Grid */}
      <div ref={scrollContainerRef} className="p-6 overflow-auto flex-1">
        <div className="min-w-full h-full">

          {/* Draft Rounds */}
          <div className="space-y-3">
            {grid.map((roundPicks, roundIndex) => (
              <div key={roundIndex} className="flex items-center gap-2">
                {/* Round Label with Direction Arrow */}
                <div className="flex-shrink-0 w-12 text-center">
                  <div className="bg-gray-200 text-gray-700 px-2 py-1 rounded font-bold text-sm flex items-center justify-center gap-1">
                    R{roundIndex + 1}
                    {(roundIndex + 1) % 2 === 1 ? (
                      <ArrowRight className="w-3 h-3 text-blue-500" />
                    ) : (
                      <ArrowLeft className="w-3 h-3 text-emerald-500" />
                    )}
                  </div>
                </div>

                {/* Round Picks - each in their team's column */}
                <div className="flex-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${draftOrder.length}, 1fr)` }}>
                  {roundPicks.map((spot, spotIndex) => (
                    <div 
                      key={spotIndex} 
                      className="relative"
                      ref={spot?.isCurrent ? currentPickRef : null}
                    >
                      {spot ? (
                        <div className={`
                          border-2 rounded-lg p-3 text-center min-h-[80px] flex flex-col justify-center transition-all duration-500
                          ${spot.isCurrent ? 'border-green-500 bg-green-50 animate-pulse shadow-lg' : ''}
                          ${spot.isNext ? 'border-yellow-500 bg-yellow-50' : ''}
                          ${!spot.isCurrent && !spot.isNext ? 'border-gray-200 bg-gray-50' : ''}
                        `}>
                          {spot.pick ? (
                            // Player picked - use PlayerSticker
                            <PlayerSticker 
                              player={spot.pick.draftedPlayer} 
                              pickNumber={spot.pickNumber}
                              className="w-full h-full"
                            />
                          ) : (
                            // Empty spot
                            <div className="space-y-1">
                              <div className="text-xs text-gray-400">#{spot.pickNumber}</div>
                              <div className="text-xs text-gray-400">
                                {spot.isCurrent ? 'PICKING...' : 'TBD'}
                              </div>
                            </div>
                          )}
                          
                          {/* Current pick indicator */}
                          {spot.isCurrent && (
                            <div className="absolute -top-2 -right-2 w-4 h-4 bg-green-500 rounded-full animate-ping"></div>
                          )}
                        </div>
                      ) : (
                        // Empty column (shouldn't happen but just in case)
                        <div className="border-2 border-gray-200 bg-gray-50 rounded-lg p-3 text-center min-h-[80px] flex flex-col justify-center">
                          <div className="text-xs text-gray-400">-</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Info Board at Bottom */}
      {started && !finished && currentPlayer && (
        <div 
          className="flex-shrink-0 bg-gradient-to-r from-blue-100 to-emerald-100 border-t px-6 py-6 transition-all duration-1000"
          style={{
            borderTopColor: currentPlayerColor || '#e5e7eb',
            borderTopWidth: currentPlayerColor ? '4px' : '1px',
          }}
        >
          <div className="flex items-center justify-between">
            {/* Left side - Current player */}
            <div className="flex items-center gap-4">
              <div 
                className="w-4 h-4 rounded-full animate-pulse"
                style={{ backgroundColor: teamColors[currentPlayer] || defaultTeamColors[0] }}
              />
              <span className="text-gray-800 font-bold text-xl italic tracking-wide">
                {currentPlayer} is on the clock
              </span>
            </div>

            {/* Right side - Timer and pick number */}
            <div className="flex items-center gap-8">
              {/* Pick number */}
              <div className="flex items-center gap-3">
                <span className="text-gray-600 font-medium text-base">PICK</span>
                <span className="bg-gray-700 text-white px-4 py-2 rounded-lg font-bold text-xl">
                  #{currentPick + 1}
                </span>
              </div>

              {/* Countdown timer - Made much more prominent */}
              <div className={`flex items-center gap-3 px-4 py-2 rounded-lg border-2 ${
                timePerPick === 0 ? 'bg-blue-50 border-blue-500' : (timeLeft <= 10 ? 'bg-red-50 border-red-500' : 'bg-white border-gray-300')
              }`}>
                <Timer className={`w-6 h-6 ${
                  timePerPick === 0 ? 'text-blue-600' : (timeLeft <= 10 ? 'text-red-600' : 'text-gray-600')
                }`} />
                <span className={`font-bold text-2xl italic ${
                  timePerPick === 0 ? 'text-blue-600' : (timeLeft <= 10 ? 'text-red-600 animate-pulse' : 'text-gray-800')
                }`}>
                  {timePerPick === 0 ? 'No Limit' : `${Math.floor(timeLeft / 60)}:${(timeLeft % 60).toString().padStart(2, '0')}`}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Splash Screen */}
      {showSplash && splashData && (
        <SplashScreen 
          pick={splashData}
          teamColor={teamColors[splashData.team]}
          onComplete={handleSplashComplete}
        />
      )}
    </div>
  );
};

export default DraftBoard; 