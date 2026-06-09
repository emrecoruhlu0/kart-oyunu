import { CARD_TYPE } from '../../../shared/events.js';
import { handPoints } from '../../../shared/scoring.js';
import { buildDeck, shuffle, draw } from './deck.js';
import {
  isPlayable,
  hasPlayable,
  applyCardEffect,
  nextIndex,
} from './rulesEngine.js';

/**
 * Tek bir el (round) için otoritatif oyun durumu. Tüm hamle doğrulaması burada.
 * order: oyuncu id'lerinin sırası (Room tarafından verilir, sabit kalır).
 */
export class Game {
  /**
   * @param {string[]} order  oyuncu id'leri (oturma sırası)
   * @param {Record<string, boolean|number>} rules
   */
  constructor(order, rules) {
    this.order = [...order];
    this.rules = rules;
    /** @type {import('./deck.js').Card[]} */
    // P3: bombCard açıksa buildDeck deste'ye bomba ekler.
    this.drawPile = shuffle(buildDeck(this.rules));
    /** @type {import('./deck.js').Card[]} */
    this.discardPile = [];
    /** @type {Map<string, import('./deck.js').Card[]>} */
    this.hands = new Map();
    this.turnIndex = 0;
    /** @type {1|-1} */
    this.direction = 1;
    this.activeColor = null;
    this.pendingDraw = 0;
    /** @type {Set<string>} say "UNO" demiş (1 karta düşerken) oyuncular */
    this.saidUno = new Set();
    /** P5: kalkanı aktif oyuncular — bir sonraki gelecek ceza onlarda iptal edilir. */
    this.shielded = new Set();
    /** @type {string|null} */
    this.winnerId = null;
    /** Bu turda oyuncu zaten kart çekti mi (drawToMatch kapalıyken pas için). */
    this.hasDrawnThisTurn = false;
    /** Blitz: sıradaki oyuncunun otomatik-oynama zaman damgası (ms epoch) ya da null.
     * Socket katmanı her tur değişiminde günceller; client geri sayım halkası çizer. */
    this.turnDeadline = null;

    this._deal();
  }

  _deal() {
    const handSize = Number(this.rules.startingHand) || 7;
    for (const id of this.order) {
      this.hands.set(id, draw(this, handSize));
    }
    // İlk açılan kart number olana kadar dene (MVP basitleştirme).
    let first = draw(this, 1)[0];
    let guard = 0;
    while (first.type !== CARD_TYPE.NUMBER && guard++ < 50) {
      this.drawPile.unshift(first);
      first = draw(this, 1)[0];
    }
    this.discardPile.push(first);
    this.activeColor = first.color;
  }

  get currentPlayerId() {
    return this.order[this.turnIndex];
  }

  get topCard() {
    return this.discardPile[this.discardPile.length - 1];
  }

  handCount(id) {
    return (this.hands.get(id) || []).length;
  }

  /** Sırayı `steps` ilerletir ve tur-bazlı bayrakları sıfırlar. */
  _advance(steps) {
    this.turnIndex = nextIndex(this.turnIndex, this.direction, this.order.length, steps);
    this.hasDrawnThisTurn = false;
  }

  /**
   * Kart oynar. Doğrulama başarısızsa { error } döner; aksi halde { events }.
   * @param {string} playerId
   * @param {string} cardId
   * @param {string} [chosenColor] wild için zorunlu
   * @param {string} [targetId]    P2: 7 ile el takası hedefi / P5: hediye-nişancı hedefi
   * @param {string} [giftCardId]  P5: hediye kartıyla verilecek elindeki kartın id'si
   */
  playCard(playerId, cardId, chosenColor, targetId, giftCardId) {
    if (this.winnerId) return { error: 'Oyun bitti.' };
    if (playerId !== this.currentPlayerId) return { error: 'Sıra sizde değil.' };

    const hand = this.hands.get(playerId);
    const idx = hand.findIndex((c) => c.id === cardId);
    if (idx === -1) return { error: 'Bu kart elinizde yok.' };
    const card = hand[idx];

    if (!isPlayable(card, this.topCard, this.activeColor, this.pendingDraw, this.rules)) {
      return { error: 'Bu kart oynanamaz.' };
    }
    // Yalnız gerçek WILD/WILD4 renk seçtirir. Diğer renksiz kartlar (bomba ve
    // P5: kalkan/hediye/nişancı/çift) renk gerektirmez — activeColor'ı değiştirmezler.
    const needsColor = card.type === CARD_TYPE.WILD || card.type === CARD_TYPE.WILD4;
    if (needsColor && !chosenColor) {
      return { error: 'Renk seçmelisiniz.' };
    }
    // P2-HOOK (kart elden çıkmadan ÖNCE doğrula): 7 oynanıyorsa geçerli takas hedefi gerekir.
    const swapErr = this._validateSevenZero(playerId, card, targetId);
    if (swapErr) return { error: swapErr };
    // P5-HOOK (kart elden çıkmadan ÖNCE doğrula): hediye geçerli hedef + verilecek kart ister.
    const giftErr = this._validateGift(playerId, card, targetId, giftCardId);
    if (giftErr) return { error: giftErr };

    // Kartı elden çıkar
    hand.splice(idx, 1);
    this.discardPile.push(card);

    // pendingDraw (ses şiddeti için) etki uygulandıktan SONRA set edilir; aşağıya bak.
    const playedEvent = { type: 'cardPlayed', playerId, card, pendingDraw: 0 };
    const events = [playedEvent];

    // UNO cezası: tam 1 kart kaldı ve "UNO" demediyse +2
    if (hand.length === 1 && this.rules.unoPenalty && !this.saidUno.has(playerId)) {
      const penalty = draw(this, 2);
      hand.push(...penalty);
      events.push({ type: 'unoPenalty', playerId, count: penalty.length });
    }
    // Karttan düştüğü için uno işaretini sıfırla (artık 0 veya >1)
    if (hand.length !== 1) this.saidUno.delete(playerId);

    // Kazanma
    if (hand.length === 0) {
      this.winnerId = playerId;
      return { events, won: true };
    }

    const { advance, events: fxEvents } = applyCardEffect(
      this, card, chosenColor, this.rules, this.order.length, playerId, targetId,
    );
    events.push(...fxEvents);

    // P3-HOOK: bomba → oynayan hariç herkes +1 çeker.
    if (card.type === CARD_TYPE.BOMB) this._applyBomb(playerId, events);
    // P2-HOOK: sevenZero açıkken number 7 → el takası, 0 → el kaydırma.
    if (this.rules.sevenZero && card.type === CARD_TYPE.NUMBER) {
      this._applySevenZero(playerId, card, targetId, events);
    }
    // P5-HOOK: kalkan → oynayan, bir sonraki gelecek cezaya karşı korunur.
    if (card.type === CARD_TYPE.SHIELD) this.shielded.add(playerId);
    // P5-HOOK: hediye → seçilen kart hedefe verilir (doğrulama yukarıda yapıldı).
    if (card.type === CARD_TYPE.GIFT) this._applyGift(playerId, targetId, giftCardId, events);
    // Birikmiş ceza miktarını cardPlayed'e yaz: client'ta kalabalık tepkisi şiddeti
    // birikme arttıkça yükselir (+2 üstüne +4 vb.).
    playedEvent.pendingDraw = this.pendingDraw;

    // Ceza kartı kondu ve stacking kapalıysa: ceza, sonraki oyuncuya hemen uygulanır.
    if (this.pendingDraw > 0 && !this.rules.stacking) {
      this._resolvePendingDraw(events);
      // ceza alan oyuncu sırasını kaybeder → onu da atla
      this._advance(advance + 1);
    } else {
      this._advance(advance);
    }

    return { events };
  }

  /** Birikmiş +2/+4 cezasını sıradaki oyuncuya çektirir. */
  _resolvePendingDraw(events) {
    const victimIdx = nextIndex(this.turnIndex, this.direction, this.order.length, 1);
    const victimId = this.order[victimIdx];
    // P5: kalkanlı kurban cezadan muaf; kalkan tek kullanımlık (tüketilir).
    if (this._consumeShield(victimId, events)) {
      this.pendingDraw = 0;
      return;
    }
    const cards = draw(this, this.pendingDraw);
    this.hands.get(victimId).push(...cards);
    events.push({ type: 'drewCards', playerId: victimId, count: cards.length, forced: true });
    this.pendingDraw = 0;
  }

  /**
   * P5: Verilen oyuncunun kalkanı varsa tüketir ve true döner (ceza iptal).
   * Yoksa false döner. Çağıran taraf true ise çekimi atlamalı.
   */
  _consumeShield(playerId, events) {
    if (!this.shielded.has(playerId)) return false;
    this.shielded.delete(playerId);
    events.push({ type: 'shieldBlocked', playerId });
    return true;
  }

  /**
   * Kart çeker. Eğer birikmiş ceza varsa (stacking açıkken pas geçiliyor) onu alır.
   * drawToMatch kapalıysa tek kart çekilir; sonra oynanabilirse oynayabilir ya da pas.
   * @returns {{ events:Array, mustPlay?:boolean } | { error:string }}
   */
  drawCard(playerId) {
    if (this.winnerId) return { error: 'Oyun bitti.' };
    if (playerId !== this.currentPlayerId) return { error: 'Sıra sizde değil.' };

    const hand = this.hands.get(playerId);
    const events = [];

    // Stacking açık ve ceza birikti: çekmek = cezayı kabul edip sırayı geçmek.
    if (this.pendingDraw > 0) {
      // P5: kalkanlı oyuncu çekmek yerine cezayı engeller (kalkan tüketilir).
      if (this._consumeShield(playerId, events)) {
        this.pendingDraw = 0;
        this.saidUno.delete(playerId);
        this._advance(1);
        return { events };
      }
      const cards = draw(this, this.pendingDraw);
      hand.push(...cards);
      events.push({ type: 'drewCards', playerId, count: cards.length, forced: true });
      this.pendingDraw = 0;
      this.saidUno.delete(playerId);
      this._advance(1);
      return { events };
    }

    if (this.hasDrawnThisTurn && !this.rules.drawToMatch) {
      return { error: 'Zaten kart çektiniz.' };
    }

    if (this.rules.drawToMatch) {
      // Oynanabilir kart gelene kadar çek (deste tükenirse dur).
      let drawn = 0;
      while (true) {
        const c = draw(this, 1);
        if (c.length === 0) break;
        hand.push(c[0]);
        drawn++;
        if (isPlayable(c[0], this.topCard, this.activeColor, 0, this.rules)) break;
      }
      events.push({ type: 'drewCards', playerId, count: drawn });
      this.saidUno.delete(playerId);
      const last = hand[hand.length - 1];
      if (last && isPlayable(last, this.topCard, this.activeColor, 0, this.rules)) {
        this.hasDrawnThisTurn = true;
        return { events, mustPlay: true }; // çekilen oynanabilir; oyna ya da (forcePlay yoksa) pas
      }
      // hiçbiri oynanamaz → sıra geçer
      this._advance(1);
      return { events };
    }

    // Tek kart çek
    const c = draw(this, 1);
    if (c.length) hand.push(c[0]);
    this.saidUno.delete(playerId);
    events.push({ type: 'drewCards', playerId, count: c.length });
    this.hasDrawnThisTurn = true;

    const playable = c[0] && isPlayable(c[0], this.topCard, this.activeColor, 0, this.rules);
    if (playable) return { events, mustPlay: true };

    // Oynanamaz → otomatik pas
    this._advance(1);
    return { events };
  }

  /** Çekip oynamayan oyuncu sırasını pas geçer (forcePlay kapalıysa). */
  passTurn(playerId) {
    if (this.winnerId) return { error: 'Oyun bitti.' };
    if (playerId !== this.currentPlayerId) return { error: 'Sıra sizde değil.' };
    if (!this.hasDrawnThisTurn) return { error: 'Önce kart çekmelisiniz.' };
    if (this.rules.forcePlay) {
      // Çekilen kart oynanabiliyorsa pas yasak
      const hand = this.hands.get(playerId);
      const last = hand[hand.length - 1];
      if (last && isPlayable(last, this.topCard, this.activeColor, 0, this.rules)) {
        return { error: 'Çektiğiniz kartı oynamalısınız.' };
      }
    }
    this._advance(1);
    return { events: [] };
  }

  /** Oyuncu "UNO" der. Son kart kalmadan önce: elinde tam 2 kart varken. */
  callUno(playerId) {
    const count = this.handCount(playerId);
    if (count === 2) {
      this.saidUno.add(playerId);
      return { events: [{ type: 'unoCalled', playerId }] };
    }
    return { error: 'Henüz UNO diyemezsiniz.' };
  }

  /**
   * Rakip UNO yakalama: hedefin elinde tam 1 kart varken UNO dememişse +2 ceza.
   * @param {string} catcherId yakalayan oyuncu
   * @param {string} targetId  UNO demeyen rakip
   */
  catchUno(catcherId, targetId) {
    if (this.winnerId) return { error: 'Oyun bitti.' };
    if (!this.rules.unoPenalty) return { error: 'UNO cezası bu odada kapalı.' };
    if (catcherId === targetId) return { error: 'Kendinizi yakalayamazsınız.' };
    if (!this.order.includes(targetId)) return { error: 'Geçersiz hedef.' };
    if (this.handCount(targetId) !== 1) return { error: 'Hedefin elinde tam 1 kart olmalı.' };
    if (this.saidUno.has(targetId)) return { error: 'Hedef zaten UNO demiş.' };

    const hand = this.hands.get(targetId);
    const penalty = draw(this, 2);
    hand.push(...penalty);
    this.saidUno.delete(targetId);
    return {
      events: [{
        type: 'unoCaught',
        catcherId,
        targetId,
        count: penalty.length,
      }],
    };
  }

  /** Skor modu: kazananın bu elde kazandığı puan = diğer ellerin toplam puanı. */
  roundPointsForWinner() {
    let total = 0;
    for (const [id, hand] of this.hands) {
      if (id !== this.winnerId) total += handPoints(hand);
    }
    return total;
  }

  // ---- P2: 7-0 kuralı (foundation stub — gövde Plan 2'de doldurulur) ----

  /**
   * 7 oynanırken takas hedefini doğrular. Geçersizse hata mesajı (string),
   * sorun yoksa null döner. sevenZero kapalı veya kart 7 değilse her zaman null.
   * @returns {string|null}
   */
  _validateSevenZero(playerId, card, targetId) {
    if (!this.rules.sevenZero) return null;
    if (card.type !== CARD_TYPE.NUMBER || card.value !== 7) return null;
    // P2: hedef oyuncu zorunlu, kendisi olamaz, oyunda olmalı.
    if (!targetId || targetId === playerId || !this.order.includes(targetId)) {
      return 'Takas için geçerli bir hedef oyuncu seçin.';
    }
    return null;
  }

  /**
   * P2: sevenZero efekti — 0 → eller yönde kayar, 7 → playerId ↔ targetId el takası.
   * targetId doğrulaması playCard içinde (_validateSevenZero) zaten yapıldı.
   */
  _applySevenZero(playerId, card, targetId, events) {
    if (card.value === 0) {
      this._rotateHands();
      events.push({ type: 'handsRotated' });
    } else if (card.value === 7) {
      this._swapHands(playerId, targetId);
      events.push({ type: 'handSwapped', playerId, targetId });
    }
  }

  /**
   * 0 kuralı: her oyuncu elini oyun yönündeki (`direction`) komşusuna verir.
   * order[i]'nin eski eli → order[nextIndex(i, direction, 1)]'e geçer.
   * Tüm Map'i atomik güncelle (önce eski elleri oku, sonra topluca yaz).
   */
  _rotateHands() {
    const n = this.order.length;
    if (n < 2) return;
    const old = this.order.map((id) => this.hands.get(id));
    for (let i = 0; i < n; i++) {
      const to = nextIndex(i, this.direction, n, 1);
      this.hands.set(this.order[to], old[i]);
    }
    // El sayıları değişti → tüm UNO işaretlerini sıfırla (yanlış ceza önlenir).
    this.saidUno.clear();
  }

  /** 7 kuralı: playerId ile targetId ellerini takas eder. */
  _swapHands(playerId, targetId) {
    const a = this.hands.get(playerId);
    const b = this.hands.get(targetId);
    this.hands.set(playerId, b);
    this.hands.set(targetId, a);
    // El sayıları değişti → iki oyuncunun UNO işaretini temizle.
    this.saidUno.delete(playerId);
    this.saidUno.delete(targetId);
  }

  // ---- P3: bomba kartı (foundation stub — gövde Plan 3'te doldurulur) ----

  /**
   * P3: bomba efekti — oynayan hariç game.order'daki herkes 1 kart çeker.
   * pendingDraw modeline uymaz; çekim herkese aynı anda anlık uygulanır.
   * activeColor değişmez (rulesEngine BOMB'u koruyor) → üstüne renk oynanabilir.
   */
  _applyBomb(playerId, events) {
    for (const pid of this.order) {
      if (pid === playerId) continue; // oynayan hariç
      // P5: kalkanlı oyuncu bombadan etkilenmez (kalkan tüketilir).
      if (this._consumeShield(pid, events)) continue;
      const c = draw(this, 1);
      if (c.length) {
        this.hands.get(pid).push(...c);
        events.push({ type: 'drewCards', playerId: pid, count: c.length, forced: true });
      }
    }
  }

  // ---- P5: hediye kartı ----

  /**
   * Hediye oynanırken hedef + verilecek kartı doğrular. Geçersizse hata mesajı
   * (string), sorun yoksa null. giftCard kapalı veya kart hediye değilse her zaman null.
   * @returns {string|null}
   */
  _validateGift(playerId, card, targetId, giftCardId) {
    if (card.type !== CARD_TYPE.GIFT) return null;
    if (!targetId || targetId === playerId || !this.order.includes(targetId)) {
      return 'Hediye için geçerli bir hedef oyuncu seçin.';
    }
    const hand = this.hands.get(playerId);
    // Hediye kartının kendisi henüz elde (çıkarılmadan önce doğruluyoruz);
    // verilecek kart elinde olmalı ve hediye kartının kendisi olmamalı.
    if (!giftCardId || giftCardId === card.id) {
      return 'Vermek için elinizden bir kart seçin.';
    }
    if (!hand.some((c) => c.id === giftCardId)) {
      return 'Verilecek kart elinizde yok.';
    }
    return null;
  }

  /**
   * P5: hediye efekti — playerId elinden giftCardId'yi çıkarıp targetId'ye verir.
   * Doğrulama playCard içinde (_validateGift) yapıldı; burada güvenle uygulanır.
   */
  _applyGift(playerId, targetId, giftCardId, events) {
    const hand = this.hands.get(playerId);
    const idx = hand.findIndex((c) => c.id === giftCardId);
    if (idx === -1) return; // savunma; doğrulama zaten geçti
    const [gifted] = hand.splice(idx, 1);
    this.hands.get(targetId).push(gifted);
    events.push({ type: 'giftGiven', playerId, targetId });
    // El sayıları değişti → UNO işaretlerini ilgili oyuncularda sıfırla.
    if (hand.length !== 1) this.saidUno.delete(playerId);
    this.saidUno.delete(targetId);
  }

  /** Sırası gelen oyuncu için otomatik hamle (disconnect timeout). */
  autoPlay(playerId) {
    // En basit güvenli hamle: çek, sonra mümkünse pas.
    const d = this.drawCard(playerId);
    if (d.error) return d;
    if (d.mustPlay) {
      // çekilen oynanabilir; forcePlay'i tetiklememek için oyna
      const hand = this.hands.get(playerId);
      const last = hand[hand.length - 1];
      // Yalnız gerçek WILD/WILD4 renk ister; diğer renksiz kartlar (bomba/kalkan/
      // hediye/nişancı/çift) renk seçtirmez.
      const needsColor = last.type === CARD_TYPE.WILD || last.type === CARD_TYPE.WILD4;
      const color = needsColor ? 'red' : undefined;
      // P2/P5: hedef gerektiren kartlar için otomatik olarak sıradaki oyuncuyu seç.
      let targetId;
      let giftCardId;
      const nextId = () => this.order[nextIndex(this.turnIndex, this.direction, this.order.length, 1)];
      if (this.rules.sevenZero && last.type === CARD_TYPE.NUMBER && last.value === 7) {
        targetId = nextId();
      } else if (last.type === CARD_TYPE.GIFT) {
        targetId = nextId();
        // Verilecek kart: hediye kartının kendisi dışında elindeki ilk kart.
        const other = hand.find((c) => c.id !== last.id);
        if (!other) return this.drawCard(playerId); // güvenlik: verecek kart yoksa hediye oynama
        giftCardId = other.id;
      }
      return this.playCard(playerId, last.id, color, targetId, giftCardId);
    }
    return d;
  }
}
