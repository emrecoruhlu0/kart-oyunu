/** Lobi ve oyun masasında oyuncu listesi. */
export default function PlayerList({ players, ownerId, meId, currentPlayerId }) {
  return (
    <ul className="player-list">
      {players.map((p) => (
        <li
          key={p.id}
          className={`player ${p.id === currentPlayerId ? 'active' : ''} ${p.connected === false ? 'offline' : ''}`}
        >
          <span className="pname">
            {p.name}
            {p.id === meId && ' (sen)'}
            {p.id === ownerId && ' 👑'}
          </span>
          {typeof p.handCount === 'number' && (
            <span className="pcards">
              {p.handCount} kart
              {p.handCount === 1 && <span className="uno-badge">UNO</span>}
            </span>
          )}
          {p.connected === false && <span className="off-badge">çevrimdışı</span>}
        </li>
      ))}
    </ul>
  );
}
