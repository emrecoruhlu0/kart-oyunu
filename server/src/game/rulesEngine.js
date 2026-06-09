import { CARD_TYPE, WILD } from '../../../shared/events.js';

export { isPlayable, hasPlayable } from '../../../shared/playable.js';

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

  // Renk güncelle. P3/P5: BOMB ve yeni özel kartlar renksiz (WILD) üretilir ama
  // activeColor'ı DEĞİŞTİRMEZ ki üstüne renk uyumlu kart oynanabilsin.
  // (Yalnız gerçek WILD/WILD4 renk seçtirir.)
  if (card.color === WILD && (card.type === CARD_TYPE.WILD || card.type === CARD_TYPE.WILD4)) {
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

    case CARD_TYPE.SKIPALL:
      // P5: oynayan hariç herkes atlanır → tur, oynayanın hemen sonraki sırasına döner.
      // n oyuncuda advance = n (tam tur) ile sıra tekrar oynayanda olur (atlanma efekti).
      advance = playerCount;
      events.push({ type: 'skipAll' });
      break;

    case CARD_TYPE.DOUBLE:
      // P5: ekstra oynama hakkı → sıra ilerlemez, aynı oyuncu bir kart daha oynar.
      advance = 0;
      events.push({ type: 'doublePlay', playerId });
      break;

    case CARD_TYPE.SHIELD:
      // P5: kalkanın koruma kurulumu Game.playCard içinde (durum erişimi orada). Event burada.
      events.push({ type: 'shieldPlayed', playerId });
      break;

    case CARD_TYPE.GIFT:
      // P5: kart aktarımı Game._applyGift içinde (el erişimi orada). Event burada.
      break;

    default:
      // number / wild: ek efekt yok.
      // P2 NOT: rules.sevenZero açıkken 7/0 efekti Game._applySevenZero'da uygulanır.
      break;
  }

  return { advance, events };
}
