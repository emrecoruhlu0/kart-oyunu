import { CARD_TYPE } from '../../shared/events.js';

const COLOR_ORDER = { red: 0, yellow: 1, green: 2, blue: 3, wild: 4 };
const TYPE_ORDER = {
  [CARD_TYPE.NUMBER]: 0,
  [CARD_TYPE.SKIP]: 1,
  [CARD_TYPE.REVERSE]: 2,
  [CARD_TYPE.DRAW2]: 3,
  [CARD_TYPE.WILD]: 4,
  [CARD_TYPE.WILD4]: 5,
  [CARD_TYPE.BOMB]: 6,
  [CARD_TYPE.SHIELD]: 7,
  [CARD_TYPE.GIFT]: 8,
  [CARD_TYPE.SKIPALL]: 9,
  [CARD_TYPE.DOUBLE]: 10,
};

/** El kartlarını renk veya tipe göre sıralar. 'none' → orijinal sıra. */
export function sortHand(cards, mode) {
  if (!mode || mode === 'none') return cards;
  return [...cards].sort((a, b) => {
    if (mode === 'color') {
      const ca = COLOR_ORDER[a.color] ?? 5;
      const cb = COLOR_ORDER[b.color] ?? 5;
      if (ca !== cb) return ca - cb;
      const ta = TYPE_ORDER[a.type] ?? 99;
      const tb = TYPE_ORDER[b.type] ?? 99;
      if (ta !== tb) return ta - tb;
      return (a.value ?? 0) - (b.value ?? 0);
    }
    const ta = TYPE_ORDER[a.type] ?? 99;
    const tb = TYPE_ORDER[b.type] ?? 99;
    if (ta !== tb) return ta - tb;
    const ca = COLOR_ORDER[a.color] ?? 5;
    const cb = COLOR_ORDER[b.color] ?? 5;
    if (ca !== cb) return ca - cb;
    return (a.value ?? 0) - (b.value ?? 0);
  });
}
