import PlayerCard from "../components/PlayerCard";
import adpPlayers from "../data/adp_enriched.json";

function Players() {
  return (
    <div className="p-6 grid grid-cols-1 sm:grid-cols-1 lg:grid-cols-1 gap-1">
      {adpPlayers.map((player) => (
        <PlayerCard key={player.playerID || player.longName} player={player} />
      ))}
    </div>
  );
}

export default Players;
