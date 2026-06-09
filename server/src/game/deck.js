import { COLORS, WILD, CARD_TYPE } from '../../../shared/events.js';

/**
 * @typedef {Object} Card
 * @property {string} id        benzersiz (ör. "red-7-12")
 * @property {string} color     'red'|'green'|'blue'|'yellow'|'wild'
 * @property {string} type      CARD_TYPE değeri
 * @property {number} [value]   number kartları için 0-9
 */

/**
 * Standart 108 kartlık UNO destesi üretir.
 * @param {Record<string, boolean|number>} [rules] P3: rules.bombCard açıksa bomba ekler.
 */
export function buildDeck(rules = {}) {
  /** @type {Card[]} */
  const deck = [];
  let seq = 0;
  const add = (color, type, value) => {
    deck.push({ id: `${color}-${type}${value ?? ''}-${seq++}`, color, type, value });
  };

  for (const color of COLORS) {
    // 0 birer tane, 1-9 ikişer tane
    add(color, CARD_TYPE.NUMBER, 0);
    for (let v = 1; v <= 9; v++) {
      add(color, CARD_TYPE.NUMBER, v);
      add(color, CARD_TYPE.NUMBER, v);
    }
    // skip / reverse / draw2 ikişer tane
    for (const type of [CARD_TYPE.SKIP, CARD_TYPE.REVERSE, CARD_TYPE.DRAW2]) {
      add(color, type);
      add(color, type);
    }
  }
  // 4 wild + 4 wild4
  for (let i = 0; i < 4; i++) {
    add(WILD, CARD_TYPE.WILD);
    add(WILD, CARD_TYPE.WILD4);
  }

  // P3: bomba kartı (renksiz; activeColor'ı değiştirmez). Flag kapalıyken hiç eklenmez.
  if (rules.bombCard) {
    for (let i = 0; i < 4; i++) add(WILD, CARD_TYPE.BOMB);
  }

  // P5: yeni özel kartlar — hepsi renksiz (WILD), activeColor'ı değiştirmez.
  // Her biri ilgili flag açıkken 4'er tane eklenir (bomba ile aynı kalıp).
  if (rules.shieldCard) {
    for (let i = 0; i < 4; i++) add(WILD, CARD_TYPE.SHIELD);
  }
  if (rules.giftCard) {
    for (let i = 0; i < 4; i++) add(WILD, CARD_TYPE.GIFT);
  }
  if (rules.skipAllCard) {
    for (let i = 0; i < 4; i++) add(WILD, CARD_TYPE.SKIPALL);
  }
  if (rules.doubleCard) {
    for (let i = 0; i < 4; i++) add(WILD, CARD_TYPE.DOUBLE);
  }

  return deck;
}

/** Fisher-Yates karıştırma (yerinde). */
export function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Çekme destesinden n kart çeker. Deste biterse, discard'ın en üstü hariç
 * kalanı karıştırıp yeni çekme destesi yapar. Yine yetmezse mevcut kadarını döner.
 * @param {import('./Game.js').Game} game
 * @param {number} n
 * @returns {Card[]}
 */
export function draw(game, n) {
  /** @type {Card[]} */
  const out = [];
  for (let i = 0; i < n; i++) {
    if (game.drawPile.length === 0) {
      if (game.discardPile.length <= 1) break; // yeniden doldurulamaz
      const top = game.discardPile.pop();
      game.drawPile = shuffle(game.discardPile);
      game.discardPile = [top];
    }
    out.push(game.drawPile.pop());
  }
  return out;
}
