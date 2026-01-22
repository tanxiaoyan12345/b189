import { User } from "lucide-react";

const PlayerSticker = ({ player, pickNumber, className = "", size = "normal" }) => {
  const { longName, position, team, headshot } = player;

  // Generate a consistent random angle for this player (between -0.75 and +0.75 degrees)
  const generateRandomAngle = (playerName) => {
    let hash = 0;
    for (let i = 0; i < playerName.length; i++) {
      const char = playerName.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    // Convert hash to angle between -0.75 and +0.75 degrees
    return ((hash % 150) - 75) / 100; // Range: -0.75 to +0.75 degrees
  };

  // Position-based colors
  const getPositionColor = (pos) => {
    switch (pos) {
      case 'RB':
        return 'from-blue-500 to-blue-600 border-blue-700';
      case 'WR':
        return 'from-green-500 to-green-600 border-green-700';
      case 'TE':
        return 'from-purple-500 to-purple-600 border-purple-700';
      case 'QB':
        return 'from-orange-500 to-orange-600 border-orange-700';
      case 'K':
        return 'from-red-500 to-red-600 border-red-700';
      case 'DST':
        return 'from-gray-500 to-gray-600 border-gray-700';
      default:
        return 'from-gray-500 to-gray-600 border-gray-700';
    }
  };

  const colorClass = getPositionColor(position);
  const randomAngle = generateRandomAngle(longName);

  // Size-based styling
  const getSizeStyles = (size) => {
    switch (size) {
      case 'compact':
        return {
          padding: 'p-0.5',
          nameText: 'text-[0.45rem]',
          detailText: 'text-[0.4rem]',
          pickBadgeSize: 'w-2.5 h-2.5 text-[0.4rem]',
          pickBadgePosition: '-top-0.5 -right-0.5',
          spacing: 'space-y-0',
          cornerCurl: 'w-1 h-1'
        };
      case 'small':
        return {
          padding: 'p-2',
          nameText: 'text-xs',
          detailText: 'text-xs',
          pickBadgeSize: 'w-5 h-5 text-xs',
          pickBadgePosition: '-top-1.5 -right-1.5',
          spacing: 'space-y-0.5',
          cornerCurl: 'w-2.5 h-2.5'
        };
      default: // normal
        return {
          padding: 'p-3',
          nameText: 'text-sm',
          detailText: 'text-xs',
          pickBadgeSize: 'w-6 h-6 text-xs',
          pickBadgePosition: '-top-2 -right-2',
          spacing: 'space-y-1',
          cornerCurl: 'w-3 h-3'
        };
    }
  };

  const sizeStyles = getSizeStyles(size);

  return (
    <div className={`absolute inset-0 ${className}`}>
      {/* Sticker Shadow - contained within bounds */}
      <div 
        className="absolute inset-1 bg-black opacity-20 rounded-xl transform blur-sm"
        style={{ transform: `rotate(${randomAngle + 0.25}deg)` }}
      ></div>
      
      {/* Main Sticker - fits within container */}
      <div 
        className={`
          absolute inset-0 bg-gradient-to-br ${colorClass} text-white rounded-xl ${sizeStyles.padding} 
          transform transition-all duration-300 hover:!rotate-0
          shadow-lg hover:shadow-xl border-2
          font-bold text-center flex flex-col justify-center
        `}
        style={{ transform: `rotate(${randomAngle}deg)` }}
      >
        {/* Pick Number Badge */}
        <div className={`absolute ${sizeStyles.pickBadgePosition} bg-white text-gray-800 rounded-full ${sizeStyles.pickBadgeSize} flex items-center justify-center font-black border-2 border-gray-300`}>
          {pickNumber}
        </div>

        {/* Player Content */}
        <div className={sizeStyles.spacing}>
          {/* Player Name - football man font */}
          <div 
            className={`${sizeStyles.nameText} font-bold tracking-wide leading-tight line-clamp-2 overflow-hidden`}
            style={{ 
              fontFamily: 'Arial, sans-serif',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              textShadow: '1px 1px 2px rgba(0,0,0,0.7)',
              letterSpacing: '0.02em'
            }}
          >
            {longName.toUpperCase()}
          </div>
          
          {/* Position & Team */}
          <div className={`${sizeStyles.detailText} font-bold opacity-90 flex items-center justify-center gap-1`}>
            <span className="bg-white bg-opacity-20 px-2 py-0.5 rounded-full">
              {position}
            </span>
            <span>•</span>
            <span>{team}</span>
          </div>
        </div>

        {/* Sticker Shine Effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-white to-transparent opacity-20 rounded-xl"></div>
        
        {/* Corner Curl Effect - contained within bounds */}
        <div className={`absolute top-1 right-1 ${sizeStyles.cornerCurl} bg-white opacity-30 rounded-bl-full transform rotate-45`}></div>
      </div>
    </div>
  );
};

export default PlayerSticker; 