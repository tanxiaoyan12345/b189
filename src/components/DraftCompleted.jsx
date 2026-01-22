import React from "react";
import { Trophy, ArrowRight, ArrowLeft, Home, Camera } from "lucide-react";
import ResultSticker from "./ResultSticker";
import domtoimage from "dom-to-image";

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

const DraftCompleted = ({ draftState, draftSettings, players, teamColors = {}, onEndDraft, onImageGenerated }) => {
  const { draftOrder, picks } = draftState;
  const { numRounds } = draftSettings;
  
  // Check if we should use mobile-optimized rendering
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const totalPicks = draftOrder.length * numRounds;
  const useMobileOptimization = isMobile && totalPicks > 150;

  // State for draft image in mobile view
  const [draftImageForMobile, setDraftImageForMobile] = React.useState(null);

  // Listen for draft image updates for mobile sharing
  React.useEffect(() => {
    const handleStorageChange = () => {
      const storedImage = localStorage.getItem('draftImage');
      if (storedImage) {
        setDraftImageForMobile(storedImage);
      }
    };

    // Check for existing image
    const storedImage = localStorage.getItem('draftImage');
    if (storedImage) {
      setDraftImageForMobile(storedImage);
    }

    // Listen for storage changes
    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Manual save image function with error handling
  const handleSaveImage = async () => {
    try {
      const element = document.getElementById('draft-results-container');
      if (!element) {
        alert('Could not find draft results to capture');
        return;
      }

      // Check draft size and warn user
      if (totalPicks > 400) {
        const proceed = confirm(`This is a large draft (${totalPicks} picks). Image generation may be slow or fail. Continue?`);
        if (!proceed) return;
      }
      
      // Calculate appropriate scale
      const baseArea = element.offsetWidth * element.offsetHeight;
      const maxSafeArea = 2000000;
      
      let scale = 2;
      if (baseArea > maxSafeArea) {
        scale = Math.max(1, Math.sqrt(maxSafeArea / baseArea));
        console.log('Large content detected, reducing scale to:', scale.toFixed(2));
      }
      
      // Show loading state
      const button = document.querySelector('#save-image-btn');
      if (button) {
        button.textContent = 'Generating...';
        button.disabled = true;
      }
      
      try {
        const dataUrl = await domtoimage.toPng(element, {
          quality: 1,
          bgcolor: '#ffffff',
          width: element.offsetWidth * scale,
          height: element.offsetHeight * scale,
          style: {
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            width: element.offsetWidth + 'px',
            height: element.offsetHeight + 'px'
          }
        });
        
        // Check size
        if (dataUrl.length > 10000000) {
          alert('Generated image is very large. This may cause browser issues.');
        }
        
                 // Download the image
         const link = document.createElement('a');
         link.download = `draft-results-${new Date().toISOString().split('T')[0]}.png`;
         link.href = dataUrl;
         link.click();
        
      } catch (genError) {
        console.error('Image generation error:', genError);
        alert(`Failed to generate image: ${genError.message}`);
      }
      
    } catch (error) {
      console.error('Save image error:', error);
      alert(`Error saving image: ${error.message}`);
    } finally {
      // Reset button
      const button = document.querySelector('#save-image-btn');
      if (button) {
        button.textContent = 'Save Image';
        button.disabled = false;
      }
        }
  };

  // Compress image data URL to reduce size
  const compressImage = (dataUrl, quality = 0.7) => {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      
      img.onload = () => {
        // Calculate compression ratio based on original size
        const originalSize = dataUrl.length;
        const targetSize = 1000000; // 1MB target
        
        if (originalSize <= targetSize) {
          resolve(dataUrl); // No compression needed
          return;
        }
        
        // Reduce canvas size if needed
        const compressionRatio = Math.sqrt(targetSize / originalSize);
        canvas.width = img.width * Math.min(compressionRatio, 1);
        canvas.height = img.height * Math.min(compressionRatio, 1);
        
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        // Try different quality levels
        let compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        
        // If still too large, reduce quality further
        if (compressedDataUrl.length > targetSize && quality > 0.3) {
          const newQuality = quality * 0.7;
          compressedDataUrl = canvas.toDataURL('image/jpeg', newQuality);
        }
        
        resolve(compressedDataUrl);
      };
      
      img.src = dataUrl;
    });
  };

  // On-demand image generation for players
  const generateImageForPlayer = async (requesterName) => {
    try {
      const element = document.getElementById('draft-results-container');
      if (!element) {
        console.error('Could not find draft results container for image generation');
        return;
      }

      // Use same logic as manual save
      const baseArea = element.offsetWidth * element.offsetHeight;
      const maxSafeArea = 2000000;
      
      let scale = 2;
      if (baseArea > maxSafeArea) {
        scale = Math.max(1, Math.sqrt(maxSafeArea / baseArea));
      }
      
      const dataUrl = await domtoimage.toPng(element, {
        quality: 1,
        bgcolor: '#ffffff',
        width: element.offsetWidth * scale,
        height: element.offsetHeight * scale,
        style: {
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          width: element.offsetWidth + 'px',
          height: element.offsetHeight + 'px'
        }
      });
      
      // Compress the image before sending
      const compressedDataUrl = await compressImage(dataUrl, 0.8);
      
      // Send to players if callback provided and size is reasonable
      if (onImageGenerated && compressedDataUrl && compressedDataUrl.length < 2000000) { // 2MB limit for compressed
        onImageGenerated(compressedDataUrl);
      } else {
        console.warn('Generated image too large or no callback available', {
          hasCallback: !!onImageGenerated,
          originalSize: dataUrl?.length,
          compressedSize: compressedDataUrl?.length,
          sizeLimit: 2000000
        });
      }
    } catch (error) {
      console.error('Failed to generate image for player:', error);
    }
  };

  // Listen for image generation requests
  React.useEffect(() => {
    const handleImageRequest = (event) => {
      const { requesterName } = event.detail;
      generateImageForPlayer(requesterName);
    };

    window.addEventListener('generateDraftImage', handleImageRequest);
    
    return () => {
      window.removeEventListener('generateDraftImage', handleImageRequest);
    };
  }, [onImageGenerated]);
   
  // Always show 16 columns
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
    // Generate CSV data
    const generateCSVData = () => {
      const headers = ['Team', 'Player Name', 'Position', 'NFL Team', 'Pick #', 'Round', 'ADP'];
      const rows = picks
        .sort((a, b) => a.overall - b.overall)
        .map(pick => {
          // Calculate round from overall pick and draft order length
          const round = Math.floor((pick.overall - 1) / draftOrder.length) + 1;
          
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

    // Generate text summary
    const generateTextSummary = () => {
      let summary = `🏈 DRAFT RESULTS\n\n`;
      
      draftOrder.forEach((teamName) => {
        const teamPicks = picks.filter(pick => pick.team === teamName);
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

    // Share functions
    const handleShareImage = async () => {
      if (!draftImageForMobile) {
        alert('Please request the draft image first');
        return;
      }
      
      try {
        // Convert data URL to blob
        const response = await fetch(draftImageForMobile);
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
          const link = document.createElement('a');
          link.download = 'draft-results.png';
          link.href = draftImageForMobile;
          link.click();
        }
      } catch (error) {
        console.error('Error sharing image:', error);
        alert('Could not share image. Image downloaded instead.');
      }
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
      try {
        // Prepare draft data for encoding
        const draftDataToShare = {
          draftState: {
            draftOrder: draftOrder,
            picks: picks,
            started: true,
            finished: true
          },
          draftSettings: {
            numRounds: numRounds,
            timePerPick: draftSettings.timePerPick || 90,
            draftOrder: draftSettings.draftOrder || 'random'
          },
          teamColors: teamColors || {},
          timestamp: new Date().toISOString(),
          totalPicks: picks.length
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

    return (
      <div className="h-full flex flex-col bg-gradient-to-br from-blue-50 via-white to-emerald-50">
        {/* DraftBox Header */}
        <header className="bg-gradient-to-r from-blue-100 to-emerald-100 shadow-sm border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-3">
              <Trophy className="w-6 h-6 text-blue-500" />
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-emerald-600 bg-clip-text text-transparent">
                  DraftBox
                </h1>
                <p className="text-xs text-gray-600 font-medium">
                  Draft Complete
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Share Panel */}
        <div className="bg-white border-b border-gray-200 p-4">
          <h3 className="text-sm font-bold text-gray-700 mb-3 text-center">📱 Share Draft Results</h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleShareImage}
              disabled={!draftImageForMobile}
              className="flex items-center justify-center gap-2 px-3 py-2 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 disabled:from-gray-400 disabled:to-gray-500 text-white text-xs font-medium rounded-lg shadow-sm transition-all duration-200"
            >
              <Camera className="w-4 h-4" />
              Image
            </button>
            <button
              onClick={handleShareCSV}
              className="flex items-center justify-center gap-2 px-3 py-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white text-xs font-medium rounded-lg shadow-sm transition-all duration-200"
            >
              <Trophy className="w-4 h-4" />
              CSV
            </button>
            <button
              onClick={handleShareText}
              className="flex items-center justify-center gap-2 px-3 py-2 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white text-xs font-medium rounded-lg shadow-sm transition-all duration-200"
            >
              📄
              Text
            </button>
            <button
              onClick={handleCopyLink}
              className="flex items-center justify-center gap-2 px-3 py-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white text-xs font-medium rounded-lg shadow-sm transition-all duration-200"
            >
              🔗
              Link
            </button>
          </div>
          {!draftImageForMobile && (
            <p className="text-xs text-gray-500 text-center mt-2">
              Request image from host to enable image sharing
            </p>
          )}
        </div>

        {/* Teams and Players */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="space-y-4">
            {draftOrder.map((teamName) => {
              const teamPicks = picks.filter(pick => pick.team === teamName);
              const teamIndex = draftOrder.indexOf(teamName);
              const teamColor = teamColors[teamName] || defaultTeamColors[teamIndex % defaultTeamColors.length];
              
              return (
                <div key={teamName} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  {/* Team Header */}
                  <div 
                    className="px-4 py-3 font-bold text-white text-center flex items-center justify-center gap-2"
                    style={{ backgroundColor: teamColor }}
                  >
                    <span className="text-lg">{teamName}</span>
                    <div className="text-sm opacity-80">({teamPicks.length})</div>
                  </div>

                  {/* Player Cards */}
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
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-bold text-gray-900 truncate text-sm">
                                {pick.draftedPlayer.longName}
                              </h4>
                              <span 
                                className="text-xs px-2 py-0.5 rounded-full font-medium text-white flex-shrink-0"
                                style={{ backgroundColor: teamColor }}
                              >
                                {pick.draftedPlayer.position}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-xs text-gray-600">
                              <span>{pick.draftedPlayer.team}</span>
                              <span className="font-medium">ADP: #{pick.draftedPlayer.overallADP}</span>
                            </div>
                          </div>

                          {/* Pick Number */}
                          <div className="text-right flex-shrink-0">
                            <div 
                              className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs"
                              style={{ backgroundColor: teamColor }}
                            >
                              {pick.overall}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              R{pick.round}
                            </div>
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
    <div className="overflow-hidden h-full flex flex-col transition-all duration-1000 bg-white">
      {/* Save Button - positioned at top right */}
      <div className="absolute top-4 right-4 z-20">
        <button
          id="save-image-btn"
          onClick={handleSaveImage}
          className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-lg transition-colors"
        >
          <Camera className="w-4 h-4" />
          Save Image
        </button>
      </div>

      <div id="draft-results-container" className="h-full flex flex-col">
        {useMobileOptimization ? (
          <MobileOptimizedView />
        ) : (
          <>
            {/* Team Headers - Clean Badge Style (16 columns, some potentially empty) */}
            <div className="flex items-center gap-1 sticky top-0 bg-gradient-to-r from-blue-100 to-emerald-100 z-10 py-2 px-3 border-b">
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

            {/* Draft Grid (exactly like DraftBoard but scaled and no scrolling) */}
            <div className="p-3 overflow-hidden flex-1">
              <div className="min-w-full h-full">
                {/* Draft Rounds */}
                <div className="space-y-0 h-full flex flex-col">
                  {grid.map((roundPicks, roundIndex) => (
                    <div key={roundIndex} className="flex items-center gap-1 flex-1">
                      {/* Round Label with Direction Arrow (exactly like DraftBoard but smaller) */}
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

                      {/* Round Picks - 16 columns (exactly like DraftBoard but smaller) */}
                      <div className="flex-1 grid gap-1 h-full" style={{ gridTemplateColumns: `repeat(${TOTAL_COLUMNS}, 1fr)` }}>
                        {roundPicks.map((spot, spotIndex) => (
                          <div key={spotIndex} className="relative h-full min-h-[2.75rem]">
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
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default DraftCompleted;