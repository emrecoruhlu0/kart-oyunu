import { MODE } from '../../../shared/events.js';
import PlayerList from '../components/PlayerList.jsx';

const MODE_LABELS = {
  [MODE.CLASSIC]: 'Klasik',
  [MODE.CUSTOM]: 'Ayarlı (oylama)',
  [MODE.QUICK]: 'Hızlı',
  [MODE.CHAOS]: 'Kaos',
  [MODE.BLITZ]: 'Blitz (süreli)',
  [MODE.SCORE]: 'Skor / Turnuva',
  [MODE.MARATHON]: 'Maraton',
  [MODE.ROULETTE]: 'Rulet',
  [MODE.NOMERCY]: 'No Mercy',
  [MODE.SEVENZERO]: '7-0 Kuralı',
  [MODE.BOMB]: 'Bomba',
  [MODE.TEAM]: 'Eşli (2v2)',
};

const MODE_DESC = {
  [MODE.CLASSIC]: 'Standart UNO (7 kart, UNO cezası açık).',
  [MODE.CUSTOM]: 'Kuralları başta oyuncular oylar.',
  [MODE.QUICK]: '5 kart, +2/+4 üst üste ve zorunlu oynama — hızlı biter.',
  [MODE.CHAOS]: 'Her şey serbest: stacking + çekerek eşleştir + zorunlu oynama.',
  [MODE.BLITZ]: 'Her sıra için süre var; süre dolunca otomatik çek + pas.',
  [MODE.SCORE]: 'Çok ellik turnuva; kalan kartlar puana çevrilir.',
  [MODE.MARATHON]: '10 kart + oynanabilir gelene kadar çek — uzun, stratejik el.',
  [MODE.ROULETTE]: 'Stacking + çekerek eşleştir + zorunlu oynama — ceza birikir.',
  [MODE.NOMERCY]: 'En agresif kombinasyon: 5 kart, stacking, zorunlu oynama, UNO cezası.',
  [MODE.SEVENZERO]: '7 oynayınca el takası, 0 oynayınca eller kayar.',
  [MODE.BOMB]: 'Destede bomba kartı var: oynanınca herkes +1 çeker.',
  [MODE.TEAM]: 'Takımlı 2v2: bir oyuncu bitirince takımı kazanır.',
};

const MODE_ORDER = [
  MODE.CLASSIC, MODE.QUICK, MODE.CHAOS,
  MODE.MARATHON, MODE.ROULETTE, MODE.NOMERCY,
  MODE.SEVENZERO, MODE.BOMB,
  MODE.BLITZ, MODE.SCORE, MODE.TEAM, MODE.CUSTOM,
];

export default function LobbyScreen({ state, actions }) {
  const { room, playerId } = state;
  const isOwner = room.ownerId === playerId;
  const enough = room.players.length >= 2;
  const cfg = room.modeConfig || {};

  return (
    <div className="screen lobby">
      <h2>Lobi</h2>

      <div className="room-code" onClick={() => navigator.clipboard?.writeText(room.code)}>
        <span className="label">Oda Kodu</span>
        <span className="code">{room.code}</span>
        <span className="hint">kopyalamak için tıkla</span>
      </div>

      <PlayerList players={room.players} ownerId={room.ownerId} meId={playerId} />

      {isOwner ? (
        <>
          <div className="mode-select">
            {MODE_ORDER.map((m) => (
              <button
                key={m}
                className={`btn ${room.mode === m ? 'primary' : ''}`}
                onClick={() => actions.setMode(m)}
              >
                {MODE_LABELS[m]}
              </button>
            ))}
          </div>
          <p className="mode-desc">{MODE_DESC[room.mode]}</p>

          {room.mode === MODE.BLITZ && (
            <div className="mode-config">
              <span className="field-label">Sıra süresi</span>
              <div className="seg">
                {[10000, 15000, 20000].map((ms) => (
                  <button
                    key={ms}
                    className={`btn ${cfg.turnTimerMs === ms ? 'primary' : ''}`}
                    onClick={() => actions.setConfig({ turnTimerMs: ms })}
                  >
                    {ms / 1000} sn
                  </button>
                ))}
              </div>
            </div>
          )}

          {room.mode === MODE.SCORE && (
            <div className="mode-config">
              <span className="field-label">Kazanma koşulu</span>
              <div className="seg">
                <button
                  className={`btn ${cfg.winBy !== 'rounds' ? 'primary' : ''}`}
                  onClick={() => actions.setConfig({ winBy: 'target' })}
                >
                  Hedef Skor
                </button>
                <button
                  className={`btn ${cfg.winBy === 'rounds' ? 'primary' : ''}`}
                  onClick={() => actions.setConfig({ winBy: 'rounds' })}
                >
                  Sabit El Sayısı
                </button>
              </div>
              {cfg.winBy === 'rounds' ? (
                <label className="field inline">
                  El sayısı
                  <input
                    type="number" min={2} max={15}
                    value={cfg.totalRounds ?? 5}
                    onChange={(e) => actions.setConfig({ totalRounds: Number(e.target.value) })}
                  />
                </label>
              ) : (
                <label className="field inline">
                  Hedef puan
                  <input
                    type="number" min={100} max={1000} step={50}
                    value={cfg.targetScore ?? 200}
                    onChange={(e) => actions.setConfig({ targetScore: Number(e.target.value) })}
                  />
                </label>
              )}
            </div>
          )}

          <button
            className="btn primary big"
            disabled={!enough}
            onClick={() => actions.startGame()}
          >
            {enough ? 'Oyunu Başlat' : 'En az 2 oyuncu gerekli'}
          </button>
        </>
      ) : (
        <p className="waiting">
          Mod: <b>{MODE_LABELS[room.mode] || 'Klasik'}</b> — sahibin başlatması bekleniyor…
        </p>
      )}

      <button className="btn ghost" onClick={() => actions.leave()}>Odadan Ayrıl</button>
    </div>
  );
}
