import { CARD_TYPE, WILD } from '../../../shared/events.js';

/**
 * Bir kartın şu anki üst karta / aktif renge oynanıp oynanamayacağını kontrol eder.
 * @param {import('./deck.js').Card} card
 * @param {import('./deck.js').Card} topCard
 * @param {string} activeColor   aktif renk (wild sonrası seçilen olabilir)
 * @param {number} pendingDraw   birikmiş +2/+4 (stacking)
 * @param {Record<string, boolean|number>} rules
 * @returns {boolean}
 */
export function isPlayable(card, topCard, activeColor, pendingDraw, rules) {
  // Birikmiş ceza varsa (stacking açık): sadece aynı tip ceza kartı konabilir.
  if (pendingDraw > 0) {
    if (!rules.stacking) return false;
    if (card.type === CARD_TYPE.WILD4) return true;
    if (card.type === CARD_TYPE.DRAW2) return true;
    return false;
  }

  // Wild kartlar her zaman oynanabilir.
  if (card.color === WILD) return true;

  // P3: Bomba her zaman oynanabilir (ceza bloğunun altında → ceza varken kaçış yok).
  if (card.type === CARD_TYPE.BOMB) return true;

  // Renk eşleşmesi
  if (card.color === activeColor) return true;

  // Sayı eşleşmesi
  if (
    card.type === CARD_TYPE.NUMBER &&
    topCard.type === CARD_TYPE.NUMBER &&
    card.value === topCard.value
  ) {
    return true;
  }

  // Aksiyon tipi eşleşmesi (skip-skip, reverse-reverse, draw2-draw2)
  if (
    card.type !== CARD_TYPE.NUMBER &&
    card.type === topCard.type
  ) {
    return true;
  }

  return false;
}

/**
 * Elde oynanabilir herhangi bir kart var mı?
 * @returns {boolean}
 */
export function hasPlayable(hand, topCard, activeColor, pendingDraw, rules) {
  return hand.some((c) => isPlayable(c, topCard, activeColor, pendingDraw, rules));
}

/** Sırayı yön ve oyuncu sayısına göre `steps` ilerletir, yeni turnIndex döner. */
export function nextIndex(turnIndex, direction, playerCount, steps = 1) {
  return ((turnIndex + direction * steps) % playerCount + playerCount) % playerCount;
}

/**
 * Oynanan kartın efektini uygular. Sırayı İLERLETMEZ — çağıran taraf
 * dönen `advance` (kaç adım atlanacağı) bilgisine göre sırayı ayarlar.
 *
 * @param {string} [playerId]  oynayan oyuncu (P2 7-0 / P3 bomba için Game'e taşınır)
 * @param {string} [targetId]  P2: 7 ile el takası hedefi
 * @returns {{ advance:number, events:Array<{type:string,[k:string]:any}> }}
 *   advance: efekt sonrası kaç oyuncu atlanacağı (1 = normal sıradaki, 2 = bir sonraki atlanır)
 */
// eslint-disable-next-line no-unused-vars -- playerId/targetId P2/P3 tarafından kullanılır
export function applyCardEffect(game, card, chosenColor, rules, playerCount, playerId, targetId) {
  const events = [];
  let advance = 1;

  // Renk güncelle. P3: BOMB renksiz (WILD) üretilir ama activeColor'ı DEĞİŞTİRMEZ
  // ki üstüne renk uyumlu kart oynanabilsin.
  if (card.color === WILD && card.type !== CARD_TYPE.BOMB) {
    game.activeColor = chosenColor;
    events.push({ type: 'colorChanged', color: chosenColor });
  } else if (card.color !== WILD) {
    game.activeColor = card.color;
  }

  switch (card.type) {
    case CARD_TYPE.SKIP:
      advance = 2;
      events.push({ type: 'skipped' });
      break;

    case CARD_TYPE.REVERSE:
      game.direction *= -1;
      events.push({ type: 'reversed' });
      // 2 kişilik oyunda reverse, skip gibi davranır (atan tekrar oynar).
      if (playerCount === 2) advance = 2;
      break;

    case CARD_TYPE.DRAW2:
      game.pendingDraw += 2;
      // Ceza, sonraki oyuncu çekemezse (stacking yok / elinde yok) sırada çözülür.
      break;

    case CARD_TYPE.WILD4:
      game.pendingDraw += 4;
      break;

    case CARD_TYPE.BOMB:
      // P3: fiili çekim Game._applyBomb içinde (draw erişimi orada). Burada sadece event.
      events.push({ type: 'bombPlayed' });
      break;

    default:
      // number / wild: ek efekt yok.
      // P2 NOT: rules.sevenZero açıkken 7/0 efekti Game._applySevenZero'da uygulanır.
      break;
  }

  return { advance, events };
}
