import { useState } from 'react';
import SplashScreen from '../components/SplashScreen';

const SplashDev = () => {
  const [showSplash, setShowSplash] = useState(true);
  const [teamColor, setTeamColor] = useState('#FF6B35');

  // Mock Baker Mayfield data
  const mockPick = {
    draftedPlayer: {
      longName: 'Baker Mayfield',
      position: 'QB',
      team: 'TB',
      headshot: 'https://a.espncdn.com/i/headshots/nfl/players/full/3052587.png'
    },
    team: 'The Bakers'
  };

  const handleComplete = () => {
    setShowSplash(false);
    // Reset after 2 seconds for easy testing
    setTimeout(() => setShowSplash(true), 2000);
  };

  const teamColors = [
    { name: 'Orange', color: '#FF6B35' },
    { name: 'Blue', color: '#4A90E2' },
    { name: 'Green', color: '#7ED321' },
    { name: 'Purple', color: '#9013FE' },
    { name: 'Red', color: '#D0021B' },
    { name: 'Gold', color: '#F5A623' },
    { name: 'Pink', color: '#E91E63' },
    { name: 'Teal', color: '#50E3C2' }
  ];

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-800 mb-8 text-center">
          Splash Screen Developer
        </h1>
        
        <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
          <h2 className="text-2xl font-semibold text-gray-700 mb-4">Controls</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Team Color
              </label>
              <div className="flex gap-2 flex-wrap">
                {teamColors.map((color) => (
                  <button
                    key={color.name}
                    onClick={() => setTeamColor(color.color)}
                    className={`
                      w-12 h-12 rounded-full border-4 transition-all
                      ${teamColor === color.color ? 'border-gray-800 scale-110' : 'border-gray-300'}
                    `}
                    style={{ backgroundColor: color.color }}
                    title={color.name}
                  />
                ))}
              </div>
            </div>
            
            <div className="flex gap-4">
              <button
                onClick={() => setShowSplash(true)}
                className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                Show Splash Screen
              </button>
              
              <button
                onClick={() => setShowSplash(false)}
                className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Hide Splash Screen
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-6">
          <h2 className="text-2xl font-semibold text-gray-700 mb-4">Mock Data</h2>
          <div className="bg-gray-50 rounded-lg p-4">
            <pre className="text-sm text-gray-600">
{JSON.stringify(mockPick, null, 2)}
            </pre>
          </div>
        </div>
      </div>

      {/* Splash Screen */}
      {showSplash && (
        <SplashScreen 
          pick={mockPick}
          teamColor={teamColor}
          onComplete={handleComplete}
        />
      )}
    </div>
  );
};

export default SplashDev; 