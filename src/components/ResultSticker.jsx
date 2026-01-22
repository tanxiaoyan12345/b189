const ResultSticker = ({ player, className = "" }) => {
  const { longName, position } = player;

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

  return (
    <div className={`w-full h-full ${className}`}>
      {/* Simple Sticker - no rotation, no shadow */}
      <div 
        className={`
          w-full h-full bg-gradient-to-br ${colorClass} text-white rounded p-0.5
          shadow-sm border border-opacity-50
          font-bold text-center flex flex-col justify-center relative
        `}
      >
        {/* Player Name - Fixed 2-line height */}
        <div className="h-[0.9rem] flex items-center justify-center z-10 relative">
          <div 
            className="text-[0.5rem] font-bold tracking-wide overflow-hidden text-center"
            style={{ 
              fontFamily: 'Arial, sans-serif',
              textShadow: '1px 1px 2px rgba(0,0,0,0.7)',
              letterSpacing: '0.02em',
              lineHeight: '0.45rem',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical'
            }}
          >
            {longName.toUpperCase()}
          </div>
        </div>

        {/* Subtle Shine Effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-white to-transparent opacity-15 rounded pointer-events-none"></div>
      </div>
    </div>
  );
};

export default ResultSticker; 