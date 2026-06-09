import { CARD_TYPE, WILD } from './events.js';

/**
 * Bir kartın şu anki üst karta / aktif renge oynanıp oynanamayacağını kontrol eder.
 * Client ipucu ve sunucu kural motoru bu fonksiyonu paylaşır.
 */
export function isPlayable(card, topCard, activeColor, pendingDraw, rules) {
  if (!topCard) return false;

  if (pendingDraw > 0) {
    if (card.type === CARD_TYPE.SHIELD) return true;
    if (!rules.stacking) return false;
    if (card.type === CARD_TYPE.WILD4) return true;
    if (card.type === CARD_TYPE.DRAW2) return true;
    return false;
  }

  if (card.color === WILD) return true;
  if (card.type === CARD_TYPE.BOMB) return true;
  if (card.color === activeColor) return true;

  if (
    card.type === CARD_TYPE.NUMBER &&
    topCard.type === CARD_TYPE.NUMBER &&
    card.value === topCard.value
  ) {
    return true;
  }

  if (card.type !== CARD_TYPE.NUMBER && card.type === topCard.type) {
    return true;
  }

  return false;
}

/** Elde oynanabilir herhangi bir kart var mı? */
export function hasPlayable(hand, topCard, activeColor, pendingDraw, rules) {
  return hand.some((c) => isPlayable(c, topCard, activeColor, pendingDraw, rules));
}
