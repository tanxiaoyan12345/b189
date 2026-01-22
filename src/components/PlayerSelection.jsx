import { useState, useEffect } from "react";
import { Search, X, Star, Users, User } from "lucide-react";
import adpPlayers from "../data/adp_enriched.json";

const PlayerSelection = ({ onSelectPlayer, onClose, draftedPlayers = [] }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedPosition, setSelectedPosition] = useState("ALL");
  const [filteredPlayers, setFilteredPlayers] = useState([]);

  // Get list of already drafted player IDs
  const draftedPlayerIds = draftedPlayers.map(pick => pick.draftedPlayer?.playerID).filter(Boolean);

  // Filter available players
  useEffect(() => {
    let filtered = adpPlayers.filter(player => {
      // Remove already drafted players
      if (draftedPlayerIds.includes(player.playerID)) {
        return false;
      }

      // Filter by position
      if (selectedPosition !== "ALL" && player.position !== selectedPosition) {
        return false;
      }

      // Filter by search term
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        return (
          player.longName.toLowerCase().includes(searchLower) ||
          player.team.toLowerCase().includes(searchLower) ||
          player.position.toLowerCase().includes(searchLower) ||
          (player.position === "DST" && (searchLower.includes("def") || searchLower.includes("defense")))
        );
      }

      return true;
    });

    // Sort by ADP (overall ranking)
    filtered.sort((a, b) => parseFloat(a.overallADP) - parseFloat(b.overallADP));

    // Limit to top 100 for performance
    setFilteredPlayers(filtered.slice(0, 100));
  }, [searchTerm, selectedPosition, draftedPlayerIds]);

  const positions = ["ALL", "QB", "RB", "WR", "TE", "K", "DST"];

  const handlePlayerSelect = (player) => {
    onSelectPlayer(player);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full mx-4 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <Star className="w-6 h-6 text-blue-500" />
            <h2 className="text-2xl font-bold text-gray-900">Select Your Pick</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Search and Filters */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Search Bar */}
            <div className="flex-1 relative">
              <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search players, teams, or positions..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            {/* Position Filter */}
            <div className="flex gap-2">
              {positions.map(position => (
                <button
                  key={position}
                  onClick={() => setSelectedPosition(position)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    selectedPosition === position
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                  }`}
                >
                  {position}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Player List */}
        <div className="flex-1 overflow-y-auto p-6">
          {filteredPlayers.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-40">
              <Users className="w-12 h-12 text-gray-400 mb-4" />
              <p className="text-lg text-gray-500 font-medium">No players found</p>
              <p className="text-gray-400">Try adjusting your search or filters</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPlayers.map(player => (
                <div
                  key={player.playerID || player.longName}
                  onClick={() => handlePlayerSelect(player)}
                  className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-lg hover:border-blue-300 transition-all duration-200 cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    {/* Player Image */}
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-gray-100 flex-shrink-0">
                      {player.headshot ? (
                        <img
                          src={player.headshot}
                          alt={player.longName}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.src = "https://a.espncdn.com/i/headshots/nophoto.png";
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <User className="w-6 h-6 text-gray-400" />
                        </div>
                      )}
                    </div>

                    {/* Player Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-bold text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                          {player.longName}
                        </h3>
                        <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full font-medium">
                          {player.position}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-sm text-gray-600">
                        <span>{player.team}</span>
                        <div className="flex items-center gap-3">
                          <span className="font-medium">ADP: #{player.overallADP}</span>
                          <span className="text-blue-600 font-medium">{player.posADP}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 bg-gray-50 rounded-b-3xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Star className="w-4 h-4" />
              <span>Showing top {filteredPlayers.length} available players</span>
            </div>
            <button
              onClick={onClose}
              className="px-6 py-2 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-xl transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PlayerSelection; 