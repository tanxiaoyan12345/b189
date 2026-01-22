import { useState, useEffect } from 'react';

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

const SplashScreen = ({ pick, teamColor, onComplete }) => {
  const [showBackground, setShowBackground] = useState(false);
  const [showLeftSide, setShowLeftSide] = useState(false);
  const [showRightSide, setShowRightSide] = useState(false);
  const [phase, setPhase] = useState('entering');

  useEffect(() => {
    if (!pick) return;

    const timer1 = setTimeout(() => {
      setShowBackground(true);
    }, 100);

    const timer2 = setTimeout(() => {
      setShowLeftSide(true);
    }, 500);

    const timer3 = setTimeout(() => {
      setShowRightSide(true);
    }, 1800);

    const timer4 = setTimeout(() => {
      setPhase('exiting');
    }, 4500);

    const timer5 = setTimeout(() => {
      onComplete();
    }, 5000);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
      clearTimeout(timer5);
    };
  }, [pick, onComplete]);

  if (!pick) return null;

  const { draftedPlayer, team } = pick;
  const { longName, position, team: nflTeam, headshot } = draftedPlayer;

  return (
    <div className={`
      fixed inset-0 z-50 flex
      transition-all duration-700 ease-in-out
      ${showBackground ? 'bg-black bg-opacity-90' : 'bg-black bg-opacity-0'}
      ${phase === 'exiting' ? 'bg-opacity-0' : ''}
    `}>
      
      {/* Dramatic Center Effects - Techy Background Lines */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Horizontal Tech Lines with Offset and Gaps */}
        {showLeftSide && [...Array(25)].map((_, index) => {
          const shouldShow = Math.random() > 0.3; // 70% chance to show line
          const yOffset = Math.random() * 15 - 7.5; // Random offset ±7.5%
          const leftOffset = Math.random() * 30; // Random start position 0-30%
          const rightOffset = Math.random() * 30; // Random end cutoff 0-30%
          return shouldShow ? (
            <div
              key={`tech-line-${index}`}
              className="absolute"
              style={{
                left: `${leftOffset}%`,
                top: `${2 + index * 3.8 + yOffset}%`,
                width: `${100 - leftOffset - rightOffset}%`,
                height: `${Math.random() * 2 + 1}px`,
                background: `linear-gradient(to right, 
                  transparent, 
                  ${teamColor || '#ffffff'}20, 
                  ${teamColor || '#ffffff'}70, 
                  ${teamColor || '#ffffff'}40, 
                  ${teamColor || '#ffffff'}20, 
                  transparent
                )`,
                opacity: 0.3 + Math.random() * 0.5,
                animation: `tech-line-pulse ${1.5 + Math.random() * 3}s ease-in-out infinite alternate`,
                animationDelay: `${index * 150 + Math.random() * 500}ms`,
                boxShadow: `0 0 6px ${teamColor || '#ffffff'}25`
              }}
            />
          ) : null;
        })}
        
        {/* Diagonal Tech Lines for Extra Depth */}
        {showLeftSide && [...Array(6)].map((_, index) => {
          const shouldShow = Math.random() > 0.4; // 60% chance to show diagonal
          return shouldShow ? (
            <div
              key={`diagonal-line-${index}`}
              className="absolute"
              style={{
                left: `${Math.random() * 20 - 10}%`,
                top: `${Math.random() * 30}%`,
                width: `${80 + Math.random() * 40}%`,
                height: '1px',
                background: `linear-gradient(to right, 
                  transparent, 
                  ${teamColor || '#ffffff'}15, 
                  ${teamColor || '#ffffff'}50, 
                  ${teamColor || '#ffffff'}15, 
                  transparent
                )`,
                transform: `rotate(${index * 8 - 25 + Math.random() * 10}deg)`,
                transformOrigin: 'left center',
                opacity: 0.15,
                animation: `diagonal-pulse ${3 + Math.random() * 4}s ease-in-out infinite alternate`,
                animationDelay: `${index * 400 + Math.random() * 800}ms`,
                boxShadow: `0 0 4px ${teamColor || '#ffffff'}15`
              }}
            />
          ) : null;
        })}
      </div>
      
      {/* Left Side - "THE PICK IS IN" */}
      <div className={`
        w-1/2 h-full flex items-center justify-start pl-16 md:pl-20 lg:pl-24 xl:pl-28
        transition-all duration-800 ease-out
        ${showLeftSide ? 'translate-x-0 opacity-100' : '-translate-x-full opacity-0'}
        ${phase === 'exiting' ? '-translate-x-full opacity-0' : ''}
      `}>
        <div className="text-left">
          <div className="space-y-1">
            {['THE', 'PICK', 'IS', 'IN'].map((word, index) => (
              <div
                key={word}
                className={`
                  text-6xl sm:text-7xl md:text-8xl lg:text-9xl xl:text-[10rem] font-black text-white tracking-wider italic leading-none
                  transition-all duration-600 ease-out
                  ${showLeftSide ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'}
                `}
                style={{ 
                  fontFamily: '"Bebas Neue", "Impact", "Arial Black", "Helvetica Black", sans-serif',
                  textShadow: '6px 6px 12px rgba(0,0,0,0.9)',
                  color: teamColor || defaultTeamColors[0],
                  transitionDelay: `${index * 200}ms`,
                  transform: 'scaleX(1.4)'
                }}
              >
                {word}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Side - Player Info */}
      <div className={`
        w-1/2 h-full flex items-center justify-center
        transition-all duration-800 ease-out
        ${showRightSide ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}
        ${phase === 'exiting' ? 'translate-x-full opacity-0' : ''}
      `}>
        <div className="text-center flex flex-col items-center">
          
          {/* Player Name - Big Above */}
          <div 
            className={`
              text-6xl md:text-7xl lg:text-8xl font-black text-white mb-6 tracking-wide
              transition-all duration-800 ease-out
              ${showRightSide ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-8'}
            `}
            style={{ 
              textShadow: '4px 4px 8px rgba(0,0,0,0.8)'
            }}
          >
            {longName.toUpperCase()}
          </div>

          {/* Position and Team - Above Image */}
          <div className={`
            flex items-center justify-center gap-6 mb-6
            transition-all duration-800 ease-out
            ${showRightSide ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}
          `}>
            <div 
              className="px-8 py-3 rounded-full font-bold text-white text-xl shadow-lg bg-gray-800 border-2"
              style={{ 
                borderColor: teamColor || defaultTeamColors[0]
              }}
            >
              {position}
            </div>
            <div className="text-white text-xl font-bold opacity-60">
              •
            </div>
            <div 
              className="px-8 py-3 rounded-full font-bold text-white text-xl shadow-lg bg-gray-800 border-2"
              style={{ 
                borderColor: teamColor || defaultTeamColors[0]
              }}
            >
              {nflTeam}
            </div>
          </div>

          {/* Player Image - Circle, centered */}
          <div className={`
            relative
            transition-all duration-1000 ease-out
            ${showRightSide ? 'translate-y-0 opacity-100' : 'translate-y-32 opacity-0'}
          `}>
            <div 
              className="w-[22rem] h-[22rem] mx-auto rounded-full border-8 overflow-hidden"
              style={{ 
                borderColor: teamColor || defaultTeamColors[0]
              }}
            >
              <img
                src={headshot}
                alt={longName}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.src = "https://a.espncdn.com/i/headshots/nophoto.png";
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes tech-line-pulse {
          0% { opacity: 0.2; transform: scaleX(0.8); }
          100% { opacity: 0.8; transform: scaleX(1.1); }
        }
        
        @keyframes diagonal-pulse {
          0% { opacity: 0.1; transform: scaleX(0.9); }
          100% { opacity: 0.4; transform: scaleX(1.2); }
        }
      `}</style>
    </div>
  );
};

export default SplashScreen; 