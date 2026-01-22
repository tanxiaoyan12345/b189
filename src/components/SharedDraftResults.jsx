import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Trophy, ArrowRight, ArrowLeft, Home, Camera, FileText, Clipboard, Share } from "lucide-react";
import ResultSticker from "./ResultSticker";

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

const SharedDraftResults = () => {
  const { encodedData } = useParams();
  const navigate = useNavigate();
  const [draftData, setDraftData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!encodedData) {
      setError("No draft data provided");
      setLoading(false);
      return;
    }

    try {
      // Decode the base64 encoded and compressed data
      const decodedString = atob(encodedData);
      const parsedData = JSON.parse(decodedString);
      
      // Validate the data structure
      if (!parsedData.draftState || !parsedData.draftSettings || !parsedData.draftState.picks) {
        throw new Error("Invalid draft data structure");
      }
      
      setDraftData(parsedData);
      setLoading(false);
    } catch (err) {
      console.error("Failed to decode draft data:", err);
      setError("Invalid or corrupted draft data");
      setLoading(false);
    }
  }, [encodedData]);

  const generateCSVData = () => {
    if (!draftData) return "";
    
    const { draftState } = draftData;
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
          pick.draftedPlayer.overallADP || 'N/A'
        ];
      });
    
    return [headers, ...rows].map(row => 
      row.map(cell => `"${cell}"`).join(',')
    ).join('\n');
  };

  const generateTextSummary = () => {
    if (!draftData) return "";
    
    const { draftState } = draftData;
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
    const currentUrl = window.location.href;
    navigator.clipboard.writeText(currentUrl).then(() => {
      alert('Share link copied to clipboard!');
    });
  };

  if (loading) {
    return (
      <div className="h-screen bg-gradient-to-br from-blue-50 via-white to-emerald-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-lg text-gray-600">Loading draft results...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen bg-gradient-to-br from-blue-50 via-white to-emerald-50 flex items-center justify-center">
        <div className="text-center">
          <Trophy className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-700 mb-2">Unable to Load Draft</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 mx-auto px-6 py-3 bg-gradient-to-r from-blue-500 to-emerald-500 hover:from-blue-600 hover:to-emerald-600 text-white font-bold rounded-xl shadow-md hover:shadow-xl transition-all duration-300"
          >
            <Home className="w-5 h-5" />
            Go to DraftBox
          </button>
        </div>
      </div>
    );
  }

  const { draftState, draftSettings, teamColors = {} } = draftData;
  const { draftOrder, picks } = draftState;
  const { numRounds } = draftSettings;

  // Check if we should use mobile-optimized rendering
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const totalPicks = draftOrder.length * numRounds;
  const useMobileOptimization = isMobile && totalPicks > 150;

  // Always show 16 columns for consistency with main draft board
  const TOTAL_COLUMNS = 16;
  
  // Create extended arrays with actual teams + empty slots
  const extendedDraftOrder = [...draftOrder];
  while (extendedDraftOrder.length < TOTAL_COLUMNS) {
    extendedDraftOrder.push(null); // null for empty columns
  }

  // Create a grid structure with 16 columns, some potentially empty
  const createDraftGrid = () => {
    const grid = [];
    for (let round = 1; round <= numRounds; round++) {
      // Create an array to hold picks for 16 positions
      const roundPicks = new Array(TOTAL_COLUMNS).fill(null);
      
      // Only fill positions for actual teams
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
          pick
        };
      }
      
      grid.push(roundPicks);
    }
    return grid;
  };

  const grid = createDraftGrid();

  // Mobile-optimized simple list view for large drafts
  const MobileOptimizedView = () => {
    return (
      <div className="bg-gradient-to-br from-blue-50 via-white to-emerald-50">
        {/* Share Panel - Sticky below main nav */}
        <div className="sticky top-[57px] z-40 bg-white border-b border-gray-200 p-4 shadow-sm">
          <h3 className="text-sm font-bold text-gray-700 mb-3 text-center">📱 Share These Results</h3>
          <div className="flex gap-2 justify-center">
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
              <Share className="w-4 h-4" />
              Link
            </button>
            <button
              onClick={() => navigate('/')}
              className="flex flex-col items-center gap-1 px-2 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs font-medium rounded-lg transition-colors"
            >
              <Home className="w-4 h-4" />
              Home
            </button>
          </div>
        </div>

        {/* Teams List - Scrollable content */}
        <div className="p-4 pb-6 relative z-10">
          <div className="space-y-4">
            {draftOrder.map((teamName, teamIndex) => {
              const teamPicks = picks.filter(pick => pick.team === teamName);
              const teamColor = teamColors[teamName] || defaultTeamColors[teamIndex % defaultTeamColors.length];
              
              return (
                <div key={teamName} className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                  {/* Team Header */}
                  <div 
                    className="px-4 py-3 font-bold text-white text-center"
                    style={{ backgroundColor: teamColor }}
                  >
                    <h3 className="text-lg">{teamName}</h3>
                    <p className="text-sm opacity-90">{teamPicks.length} picks</p>
                  </div>
                  
                  {/* Team Picks */}
                  <div className="p-3 space-y-3">
                    {teamPicks
                      .sort((a, b) => a.overall - b.overall)
                      .map(pick => (
                        <div 
                          key={pick.overall} 
                          className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100 shadow-sm"
                        >
                          {/* Player Image */}
                          <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-100 flex-shrink-0 border-2 border-gray-200">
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
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <h4 className="font-bold text-gray-900">{pick.draftedPlayer.longName}</h4>
                              <span className="text-xs font-bold text-gray-500">#{pick.overall}</span>
                            </div>
                            <p className="text-sm text-gray-600">
                              {pick.draftedPlayer.position} {pick.draftedPlayer.team}
                              {pick.draftedPlayer.overallADP && (
                                <span className="ml-2 text-xs text-gray-500">ADP {pick.draftedPlayer.overallADP}</span>
                              )}
                            </p>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation Bar - Fixed at top */}
      <div className="sticky top-0 z-50 bg-gradient-to-r from-blue-100 to-emerald-100 shadow-sm border-b border-gray-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-blue-500" />
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-emerald-600 bg-clip-text text-transparent">
                DraftBox
              </h1>
              <p className="text-xs text-gray-600 font-medium">
                Shared Draft Results
              </p>
            </div>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={handleShareCSV}
              className="flex items-center gap-1 px-3 py-2 bg-green-50 hover:bg-green-100 text-green-600 text-xs font-medium rounded-lg transition-colors"
            >
              <FileText className="w-4 h-4" />
              CSV
            </button>
            <button
              onClick={handleShareText}
              className="flex items-center gap-1 px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-600 text-xs font-medium rounded-lg transition-colors"
            >
              <Clipboard className="w-4 h-4" />
              Text
            </button>
            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1 px-3 py-2 bg-orange-50 hover:bg-orange-100 text-orange-600 text-xs font-medium rounded-lg transition-colors"
            >
              <Share className="w-4 h-4" />
              Link
            </button>
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-1 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs font-medium rounded-lg transition-colors"
            >
              <Home className="w-4 h-4" />
              Home
            </button>
          </div>
        </div>
      </div>

      {/* Main Content - Scrollable */}
      <div className="pb-6">
        {useMobileOptimization ? (
          <MobileOptimizedView />
        ) : (
          <>
            {/* Team Headers - Sticky below navigation */}
            <div className="sticky top-[57px] z-40 flex items-center gap-1 bg-gradient-to-r from-blue-100 to-emerald-100 py-2 px-3 border-b border-gray-200 shadow-sm">
              {/* Empty space to align with round labels */}
              <div className="flex-shrink-0 w-8"></div>
              
              {/* Team Headers - Always 16 columns */}
              <div className="flex-1 flex gap-1">
                {extendedDraftOrder.map((team, index) => (
                  <div key={index} className="flex-1 text-center">
                    {team ? (
                      <div 
                        className="bg-gray-200 text-gray-700 px-2 py-1.5 font-bold text-sm rounded-lg shadow-sm border-2 flex items-center justify-center"
                        style={{ 
                          borderColor: teamColors[team] || defaultTeamColors[index % defaultTeamColors.length]
                        }}
                      >
                        <span className="truncate">{team}</span>
                      </div>
                    ) : (
                      <div className="bg-gray-100 text-gray-400 px-2 py-1.5 font-bold text-sm rounded-lg border-2 border-gray-200 flex items-center justify-center">
                        <span className="text-xs">-</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Draft Grid - Scrollable content */}
            <div className="p-3 relative z-10">
              <div className="space-y-1">
                {grid.map((roundPicks, roundIndex) => (
                  <div key={roundIndex} className="flex items-center gap-1 min-h-[3rem]">
                    {/* Round Label with Direction Arrow */}
                    <div className="flex-shrink-0 w-8 text-center">
                      <div className="bg-gray-200 text-gray-700 px-1 py-0.5 rounded font-bold text-xs flex items-center justify-center gap-0.5">
                        R{roundIndex + 1}
                        {(roundIndex + 1) % 2 === 1 ? (
                          <ArrowRight className="w-2 h-2 text-blue-500" />
                        ) : (
                          <ArrowLeft className="w-2 h-2 text-emerald-500" />
                        )}
                      </div>
                    </div>

                    {/* Round Picks - 16 columns */}
                    <div className="flex-1 grid gap-1" style={{ gridTemplateColumns: `repeat(${TOTAL_COLUMNS}, 1fr)` }}>
                      {roundPicks.map((spot, spotIndex) => (
                        <div key={spotIndex} className="relative min-h-[2.75rem]">
                          {spot ? (
                            <div className="border-2 border-gray-200 bg-gray-50 rounded-lg p-0.5 text-center h-full flex flex-col justify-center transition-all duration-500">
                              {spot.pick ? (
                                // Player picked - use simplified ResultSticker
                                <ResultSticker 
                                  player={spot.pick.draftedPlayer}
                                  className="w-full h-full"
                                />
                              ) : (
                                // Empty spot
                                <div className="space-y-0.5">
                                  <div className="text-xs text-gray-400">#{spot.pickNumber}</div>
                                  <div className="text-xs text-gray-400">-</div>
                                </div>
                              )}
                            </div>
                          ) : (
                            // Empty column for teams that don't exist
                            <div className="border-2 border-gray-100 bg-gray-50 rounded-lg p-1 text-center h-full flex flex-col justify-center opacity-50">
                              <div className="text-xs text-gray-300">-</div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default SharedDraftResults; 