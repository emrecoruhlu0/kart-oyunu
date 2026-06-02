import Avatar from '../components/Avatar.jsx';

/** Skor modu: el bitti, turnuva sürüyor. Kümülatif skor + "Sonraki El". */
export default function RoundSummaryScreen({ state, actions }) {
  const { roundOver, room, playerId } = state;
  const isOwner = room?.ownerId === playerId;
  // roundOver yoksa (örn. rejoin) oda görünümündeki skorları kullan.
  const scores = roundOver?.scores || room?.scores || [];
  const cfg = room?.modeConfig || {};
  const winnerName = roundOver?.winnerName || '—';
  const iWon = roundOver?.winnerId === playerId;

  const avatarOf = (id) => room?.players?.find((p) => p.id === id)?.avatar;
  const goal = (roundOver?.winBy ?? cfg.winBy) === 'rounds'
    ? `El ${roundOver?.roundNumber ?? room?.roundNumber} / ${roundOver?.totalRounds ?? cfg.totalRounds}`
    : `Hedef: ${roundOver?.targetScore ?? cfg.targetScore} puan`;

  return (
    <div className="screen round-summary">
      <h2>{iWon ? '🎉 Eli kazandın!' : 'El bitti'}</h2>
      <p className="winner">
        El kazananı: <b>{winnerName}</b>
        {typeof roundOver?.roundPoints === 'number' && ` (+${roundOver.roundPoints} puan)`}
      </p>
      <p className="goal">{goal}</p>

      <ol className="standings score">
        {scores.map((s, i) => (
          <li key={s.id} className={s.id === playerId ? 'me' : ''}>
            <span className="rank">{i + 1}.</span>
            <Avatar id={avatarOf(s.id)} name={s.name} size={32} />
            <span className="sname">{s.name}{s.id === playerId && ' (sen)'}</span>
            <span className="sscore">{s.score} puan</span>
          </li>
        ))}
      </ol>

      {isOwner ? (
        <button className="btn primary big" onClick={() => actions.nextRound()}>
          Sonraki El
        </button>
      ) : (
        <p className="waiting">Sahibin sonraki eli başlatması bekleniyor…</p>
      )}
      <button className="btn ghost" onClick={() => actions.leave()}>Çık</button>
    </div>
  );
}
