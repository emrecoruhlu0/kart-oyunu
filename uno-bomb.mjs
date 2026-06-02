// P3 (bomba kartı) birim testi. Çalıştır: `node uno-bomb.mjs`
// Game'i kurar, bir oyuncunun eline bomba koyar, oynatıp oynayan hariç herkesin
// elinin +1 olduğunu, oynayanın elinin artmadığını ve bombPlayed event'inin
// yayıldığını doğrular. Ayrıca buildDeck koşulunu ve puanı kontrol eder.
import { Game } from './server/src/game/Game.js';
import { rulesForMode, defaultRules } from './shared/rules.js';
import { MODE, CARD_TYPE, WILD } from './shared/events.js';
import { buildDeck } from './server/src/game/deck.js';
import { cardPoints } from './shared/scoring.js';

let passed = 0;
let failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; }
  else { failed++; console.error('  ✗ ' + msg); }
}

function setup(playerCount = 3) {
  const order = Array.from({ length: playerCount }, (_, i) => `p${i}`);
  const g = new Game(order, rulesForMode(MODE.BOMB)); // { ..., bombCard:true }
  g.discardPile = [{ id: 'top', color: 'red', type: CARD_TYPE.NUMBER, value: 5 }];
  g.activeColor = 'red';
  g.turnIndex = 0;
  g.direction = 1;
  // Çekme destesini deterministik doldur: 10 sıradan kart.
  g.drawPile = Array.from({ length: 10 }, (_, i) => ({ id: `dp${i}`, color: 'blue', type: CARD_TYPE.NUMBER, value: 1 }));
  return { g, order };
}

const num = (color, value, id) => ({ id, color, type: CARD_TYPE.NUMBER, value });
const bomb = (id) => ({ id, color: WILD, type: CARD_TYPE.BOMB });

// --- Test 1: bomba oynanınca oynayan hariç herkes +1 çeker ---
{
  const { g } = setup(3);
  g.hands.set('p0', [bomb('cB'), num('blue', 3, 'a')]); // oynayınca 1 kart kalır
  g.hands.set('p1', [num('blue', 1, 'd')]);             // 1 → 2 olmalı
  g.hands.set('p2', [num('green', 2, 'e')]);            // 1 → 2 olmalı
  g.saidUno.add('p0'); // p0 1'e düşecek; UNO de ki ceza dalı tetiklenmesin

  const res = g.playCard('p0', 'cB');
  assert(!res.error, 'bomba hatasız oynanmalı: ' + (res.error || ''));
  assert(g.handCount('p0') === 1, `oynayan p0 eli artmamalı (1), oldu ${g.handCount('p0')}`);
  assert(g.handCount('p1') === 2, `p1 +1 olmalı (2), oldu ${g.handCount('p1')}`);
  assert(g.handCount('p2') === 2, `p2 +1 olmalı (2), oldu ${g.handCount('p2')}`);
  assert(res.events.some((e) => e.type === 'bombPlayed'), 'bombPlayed event yayılmalı');
}

// --- Test 2: bomba activeColor'ı DEĞİŞTİRMEZ (üstüne renk oynanabilsin) ---
{
  const { g } = setup(2);
  g.hands.set('p0', [bomb('cB'), num('blue', 3, 'a')]);
  g.hands.set('p1', [num('green', 2, 'e')]);
  g.playCard('p0', 'cB');
  assert(g.activeColor === 'red', `bomba sonrası activeColor 'red' korunmalı, oldu '${g.activeColor}'`);
}

// --- Test 3: buildDeck — bombCard açıkken 4 bomba, kapalıyken 0 ---
{
  const withBomb = buildDeck({ ...defaultRules(), bombCard: true });
  const without = buildDeck(defaultRules());
  const countBomb = (d) => d.filter((c) => c.type === CARD_TYPE.BOMB).length;
  assert(countBomb(withBomb) === 4, `bombCard açıkken 4 bomba bekleniyor, oldu ${countBomb(withBomb)}`);
  assert(countBomb(without) === 0, `bombCard kapalıyken 0 bomba bekleniyor, oldu ${countBomb(without)}`);
}

// --- Test 4: puan — bomba 40 ---
{
  assert(cardPoints(bomb('x')) === 40, `bomba puanı 40 bekleniyor, oldu ${cardPoints(bomb('x'))}`);
}

console.log(`\nBomba testleri: ${passed} geçti, ${failed} kaldı`);
process.exit(failed ? 1 : 0);
