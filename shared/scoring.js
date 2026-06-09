// Skor/Turnuva modu kart puanlaması (standart UNO). Hem server (el sonu puan
// hesabı) hem client (el özeti) bunu import eder.

import { CARD_TYPE } from './events.js';

/** Bir kartın puan değeri: sayı=değer, wild/wild4=50, aksiyon=20. */
export function cardPoints(card) {
  if (!card) return 0;
  if (card.type === CARD_TYPE.NUMBER) return card.value || 0;
  if (card.type === CARD_TYPE.WILD || card.type === CARD_TYPE.WILD4) return 50;
  if (card.type === CARD_TYPE.BOMB) return 40; // P3: bomba kartı
  // P5: yeni özel kartlar.
  if (card.type === CARD_TYPE.SHIELD) return 30;
  if (card.type === CARD_TYPE.GIFT) return 30;
  if (card.type === CARD_TYPE.SKIPALL) return 40;
  if (card.type === CARD_TYPE.DOUBLE) return 40;
  return 20; // skip / reverse / draw2
}

/** Bir eldeki kartların toplam puanı. */
export function handPoints(hand) {
  return (hand || []).reduce((sum, c) => sum + cardPoints(c), 0);
}
