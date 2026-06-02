import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar.jsx';

/**
 * Oyuncuları oval bir masa etrafına dizer. "Ben" altta sabit. Merkez (children)
 * deste + atılan kart için. Aktif oyuncu glow/pulse alır; Blitz modunda etrafında
 * yerel animasyonlu geri sayım halkası çizilir.
 *
 * @param {{
 *  players: Array, currentPlayerId: string, meId: string, ownerId?: string,
 *  turnDeadline?: number|null, turnTimerMs?: number|null,
 *  emotes?: Record<string,string>, children?: any
 * }} props
 */
export default function CircleTable({
  players, currentPlayerId, meId, ownerId,
  turnDeadline, turnTimerMs, emotes = {}, children,
}) {
  // "Ben" listenin başına gelsin ki altta (90°) otursun.
  const meIdx = Math.max(0, players.findIndex((p) => p.id === meId));
  const seated = players.length
    ? [...players.slice(meIdx), ...players.slice(0, meIdx)]
    : [];
  const N = seated.length || 1;

  return (
    <div className="circle-table">
      <div className="table-felt" />
      {seated.map((p, i) => {
        // i=0 → alt (90°). Saat yönünde diz.
        const angle = Math.PI / 2 + (2 * Math.PI * i) / N;
        const x = 50 + 44 * Math.cos(angle); // % (yatay yarıçap)
        const y = 50 + 40 * Math.sin(angle); // % (dikey yarıçap)
        const active = p.id === currentPlayerId;
        return (
          <div
            key={p.id}
            className={`seat ${active ? 'active' : ''} ${p.connected === false ? 'offline' : ''}${
              p.team === 0 || p.team === 1 ? ` team-${p.team}` : ''
            }`}
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <div className="seat-avatar-wrap">
              {active && turnTimerMs ? (
                <CountdownRing deadline={turnDeadline} duration={turnTimerMs} />
              ) : null}
              <Avatar id={p.avatar} name={p.name} size={56} className={active ? 'ring' : ''} />
              {(p.handCount === 1 || p.saidUno) && <span className="seat-uno">UNO</span>}
              {emotes[p.id] && <span className="emote-bubble">{emotes[p.id]}</span>}
            </div>
            <div className="seat-name">
              {p.name}
              {p.id === meId && ' (sen)'}
              {p.id === ownerId && ' 👑'}
            </div>
            {typeof p.handCount === 'number' && (
              <div className="seat-count">{p.handCount} kart</div>
            )}
            {p.connected === false && <div className="seat-off">çevrimdışı</div>}
          </div>
        );
      })}
      <div className="table-center">{children}</div>
    </div>
  );
}

/**
 * Aktif oyuncunun avatarı etrafında daralan SVG halka. Mutlak sunucu zamanına
 * güvenmez: her render'da kalan süreyi deadline'dan tahmin eder, requestAnimationFrame
 * ile yereli akıtır. Yeşil → kırmızı.
 */
function CountdownRing({ deadline, duration }) {
  const [frac, setFrac] = useState(1);
  const raf = useRef(0);

  useEffect(() => {
    if (!deadline || !duration) { setFrac(1); return; }
    const tick = () => {
      const remaining = deadline - Date.now();
      const f = Math.max(0, Math.min(1, remaining / duration));
      setFrac(f);
      if (f > 0) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [deadline, duration]);

  const R = 30;
  const C = 2 * Math.PI * R;
  // frac yüksekken yeşil, düşerken kırmızı.
  const hue = Math.round(120 * frac);
  return (
    <svg className="turn-ring" viewBox="0 0 68 68" aria-hidden="true">
      <circle className="turn-ring-bg" cx="34" cy="34" r={R} />
      <circle
        className="turn-ring-fg"
        cx="34" cy="34" r={R}
        stroke={`hsl(${hue} 80% 50%)`}
        strokeDasharray={C}
        strokeDashoffset={C * (1 - frac)}
        transform="rotate(-90 34 34)"
      />
    </svg>
  );
}
