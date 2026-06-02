import { PHASE, MODE } from '../../shared/events.js';

/**
 * Lobi / genel oda görünümü — herkese aynı (gizli bilgi yok).
 * @param {import('./Room.js').Room} room
 */
export function roomView(room) {
  return {
    code: room.code,
    phase: room.phase,
    mode: room.mode,
    modeConfig: room.modeConfig,
    roundNumber: room.roundNumber,
    ownerId: room.ownerId,
    // Skor modunda kümülatif puanlar (azalan), diğer modlarda boş.
    scores: room.mode === MODE.SCORE
      ? room.order
          .map((id) => ({ id, name: room.players.get(id)?.name, score: room.scores.get(id) || 0 }))
          .sort((a, b) => b.score - a.score)
      : [],
    players: room.order.map((id) => {
      const p = room.players.get(id);
      return { id, name: p.name, connected: p.connected, avatar: p.avatar };
    }),
  };
}

/**
 * Belirli bir oyuncuya özel oyun görünümü. Rakiplerin elleri ASLA gönderilmez,
 * yalnız kart sayısı. Hile bu yüzden imkansız.
 * @param {import('./Room.js').Room} room
 * @param {string} playerId
 */
export function gameView(room, playerId) {
  const g = room.game;
  if (!g) return { phase: room.phase };

  return {
    phase: room.phase,
    mode: room.mode,
    direction: g.direction,
    activeColor: g.activeColor,
    topCard: g.topCard,
    currentPlayerId: g.currentPlayerId,
    drawPileCount: g.drawPile.length,
    pendingDraw: g.pendingDraw,
    // Blitz geri sayım halkası: client turnTimerMs boyunca yerel animasyon yapar.
    turnDeadline: g.turnDeadline,
    turnTimerMs: room.mode === MODE.BLITZ ? room.modeConfig.turnTimerMs : null,
    you: {
      id: playerId,
      hand: g.hands.get(playerId) || [],
      saidUno: g.saidUno.has(playerId),
    },
    players: room.order.map((id) => {
      const p = room.players.get(id);
      return {
        id,
        name: p.name,
        avatar: p.avatar,
        handCount: g.handCount(id),
        saidUno: g.saidUno.has(id),
        connected: p.connected,
      };
    }),
  };
}

/** Oylama ilerleme görünümü. */
export function voteView(room, playerId) {
  const rules = room.voting.defs.map((def) => {
    const tally = room.voting.tally(def.id);
    return {
      id: def.id,
      label: def.label,
      type: def.type,
      choices: def.choices,
      tally,
      voted: room.voting.hasVoted(playerId, def.id),
    };
  });
  return {
    rules,
    totalPlayers: room.order.length,
    finishedPlayers: room.voting.finishedCount(room.order),
  };
}
