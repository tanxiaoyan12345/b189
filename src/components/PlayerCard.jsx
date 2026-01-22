const PlayerCard = ({ player }) => {
  const { longName, position, team, overallADP, posADP, headshot } = player;

  return (
    <div className="flex items-center gap-4 p-4 bg-white shadow-md rounded-2xl border border-gray-100 w-full max-w-md">
      <img
        src={headshot}
        alt={longName}
        className="w-16 h-16 rounded-full object-cover border border-gray-200"
        onError={(e) => {
          e.currentTarget.src = "https://a.espncdn.com/i/headshots/nophoto.png";
        }}
      />
      <div className="flex flex-col">
        <span className="text-lg font-semibold">{longName}</span>
        <span className="text-sm text-gray-500">
          {position} • {team}
        </span>
        <span className="text-xs text-gray-400">
          ADP: #{overallADP} ({posADP})
        </span>
      </div>
    </div>
  );
};

export default PlayerCard;
