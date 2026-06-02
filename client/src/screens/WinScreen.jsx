import Avatar from '../components/Avatar.jsx';

export default function WinScreen({ state, actions }) {
  const { gameOver, room, playerId } = state;
  const isOwner = room?.ownerId === playerId;
  const standings = gameOver?.standings || [];
  const iWon = gameOver?.winnerId === playerId;
  // Skor modu: standings puan içerir; diğer modlar kalan kart sayısı.
  const isScore = Array.isArray(gameOver?.scores) && gameOver.scores.length > 0;
  const avatarOf = (id) => room?.players?.find((p) => p.id === id)?.avatar;

  return (
    <div className="screen win">
      <h2>{iWon ? '🎉 Kazandın!' : 'Oyun Bitti'}</h2>
      <p className="winner">Kazanan: <b>{gameOver?.winnerName || '—'}</b></p>

      <ol className="standings">
        {standings.map((s, i) => (
          <li key={s.id} className={s.id === playerId ? 'me' : ''}>
            <span className="rank">{i + 1}.</span>
            <Avatar id={avatarOf(s.id)} name={s.name} size={32} />
            <span className="sname">{s.name}{s.id === playerId && ' (sen)'}</span>
            <span className="scards">
              {isScore ? `${s.score} puan` : `${s.handCount} kart kaldı`}
            </span>
          </li>
        ))}
      </ol>

      {isOwner ? (
        <button className="btn primary big" onClick={() => actions.restart()}>
          Tekrar Oyna
        </button>
      ) : (
        <p className="waiting">Sahibin yeni oyunu başlatması bekleniyor…</p>
      )}
      <button className="btn ghost" onClick={() => actions.leave()}>Çık</button>
    </div>
  );
}
