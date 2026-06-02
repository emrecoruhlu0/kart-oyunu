export default function VotingScreen({ state, actions }) {
  const { vote } = state;
  if (!vote) return <div className="screen"><p>Oylama yükleniyor…</p></div>;

  return (
    <div className="screen voting">
      <h2>Kural Oylaması</h2>
      <p className="subtitle">
        {vote.finishedPlayers}/{vote.totalPlayers} oyuncu oylamasını bitirdi
      </p>

      <div className="rules">
        {vote.rules.map((r) => (
          <div key={r.id} className={`rule-card ${r.voted ? 'voted' : ''}`}>
            <div className="rule-label">{r.label}</div>

            {r.type === 'bool' ? (
              <div className="rule-options">
                <button className="btn small" onClick={() => actions.castVote(r.id, true)}>
                  Evet <span className="cnt">{r.tally.yes}</span>
                </button>
                <button className="btn small" onClick={() => actions.castVote(r.id, false)}>
                  Hayır <span className="cnt">{r.tally.no}</span>
                </button>
              </div>
            ) : (
              <div className="rule-options">
                {r.choices.map((ch) => (
                  <button
                    key={ch.value}
                    className="btn small"
                    onClick={() => actions.castVote(r.id, ch.value)}
                  >
                    {ch.label} <span className="cnt">{r.tally.counts?.[ch.value] ?? 0}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <p className="hint">Herkes tüm kuralları oylayınca oyun otomatik başlar.</p>
    </div>
  );
}
