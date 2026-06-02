// P2 (7-0 kuralı) birim testi. Çalıştır: `node uno-sevenzero.mjs`
// Game'i kurar, elleri/üst kartı elle ayarlar, 7 ve 0 oynatıp hands Map'inin
// doğru değiştiğini ve UNO işaretlerinin sıfırlandığını doğrular.
import { Game } from './server/src/game/Game.js';
import { rulesForMode } from './shared/rules.js';
import { MODE, CARD_TYPE } from './shared/events.js';

let passed = 0;
let failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; }
  else { failed++; console.error('  ✗ ' + msg); }
}

// Üst kartı number-5 yapıp, oynanacak kartı elin başına koyan yardımcı.
function setup(playerCount = 3) {
  const order = Array.from({ length: playerCount }, (_, i) => `p${i}`);
  const rules = rulesForMode(MODE.SEVENZERO); // { ..., sevenZero:true }
  const g = new Game(order, rules);
  // Deterministik üst kart: kırmızı 5 (her renk/sayı eşleşir).
  g.discardPile = [{ id: 'top', color: 'red', type: CARD_TYPE.NUMBER, value: 5 }];
  g.activeColor = 'red';
  g.turnIndex = 0;
  g.direction = 1;
  return { g, order };
}

// number kart üret (oynanan)
const num = (color, value, id) => ({ id, color, type: CARD_TYPE.NUMBER, value });

// --- Test 1: 7 takası, ellerin yer değiştirmesi ---
{
  const { g, order } = setup(3);
  // p0 elinde bir 7 + dolgu; p1, p2 farklı sayıda kart.
  g.hands.set('p0', [num('red', 7, 'c7'), num('blue', 3, 'a'), num('green', 4, 'b')]); // 3 kart
  g.hands.set('p1', [num('blue', 1, 'd')]);          // 1 kart
  g.hands.set('p2', [num('green', 2, 'e'), num('yellow', 8, 'f')]); // 2 kart
  g.saidUno.add('p1'); // p1 UNO demiş

  const before1 = g.handCount('p1');
  const res = g.playCard('p0', 'c7', undefined, 'p1');
  assert(!res.error, '7 takası hatasız oynanmalı: ' + (res.error || ''));
  // p0 oynadıktan sonra elinden 7 çıktı → 2 kart kaldı, sonra p1 (1 kart) ile takas.
  assert(g.handCount('p0') === before1, `7 sonrası p0 = eski p1 (1) bekleniyor, oldu ${g.handCount('p0')}`);
  assert(g.handCount('p1') === 2, `7 sonrası p1 = oynayanın kalan eli (2) bekleniyor, oldu ${g.handCount('p1')}`);
  assert(!g.saidUno.has('p1'), 'takas sonrası p1 UNO işareti sıfırlanmalı');
  assert(res.events.some((e) => e.type === 'handSwapped'), 'handSwapped event yayılmalı');
}

// --- Test 2: 7 hedefsiz oynanırsa hata ---
{
  const { g } = setup(3);
  g.hands.set('p0', [num('red', 7, 'c7')]);
  // Tek kartla oynarsa kazanırdı; ikinci kart ekleyelim ki takas dalına gelsin.
  g.hands.set('p0', [num('red', 7, 'c7'), num('blue', 3, 'x')]);
  const res = g.playCard('p0', 'c7'); // targetId yok
  assert(!!res.error, 'hedefsiz 7 oynamak hata vermeli');
}

// --- Test 3: 0 kaydırma, yön=1 (eller komşuya kayar) ---
{
  const { g, order } = setup(3);
  g.hands.set('p0', [num('red', 0, 'c0'), num('blue', 3, 'a')]); // oynayınca 1 kart kalır
  g.hands.set('p1', [num('blue', 1, 'd'), num('green', 9, 'g'), num('yellow', 6, 'h')]); // 3
  g.hands.set('p2', [num('green', 2, 'e')]); // 1
  g.saidUno.add('p0'); // 1'e düşeceği için UNO de → kaydırmayı izole et (ceza yok)
  // Oynamadan önceki "kalan el sayıları": p0→1, p1→3, p2→1
  const res = g.playCard('p0', 'c0');
  assert(!res.error, '0 hatasız oynanmalı: ' + (res.error || ''));
  // direction=1 → order[i] eli order[i+1]'e geçer. Kalanlar: p0=1,p1=3,p2=1
  // p0(1)→p1, p1(3)→p2, p2(1)→p0  ⇒ p0=1(eski p2), p1=1(eski p0), p2=3(eski p1)
  assert(g.handCount('p1') === 1, `kaydırma sonrası p1 (eski p0=1) bekleniyor, oldu ${g.handCount('p1')}`);
  assert(g.handCount('p2') === 3, `kaydırma sonrası p2 (eski p1=3) bekleniyor, oldu ${g.handCount('p2')}`);
  assert(g.handCount('p0') === 1, `kaydırma sonrası p0 (eski p2=1) bekleniyor, oldu ${g.handCount('p0')}`);
  assert(res.events.some((e) => e.type === 'handsRotated'), 'handsRotated event yayılmalı');
}

// --- Test 4: 0 kaydırma, yön=-1 (ters) ---
{
  const { g } = setup(3);
  g.direction = -1;
  g.hands.set('p0', [num('red', 0, 'c0'), num('blue', 3, 'a')]); // kalan 1
  g.hands.set('p1', [num('blue', 1, 'd'), num('green', 9, 'g')]); // 2
  g.hands.set('p2', [num('green', 2, 'e'), num('yellow', 6, 'h'), num('red', 8, 'i')]); // 3
  g.saidUno.add('p0'); // 1'e düşecek → ceza yok ki kaydırma izole olsun
  g.playCard('p0', 'c0');
  // direction=-1 → order[i] eli order[i-1]'e geçer. Kalan: p0=1,p1=2,p2=3
  // p0(1)→p2, p1(2)→p0, p2(3)→p1 ⇒ p0=2,p1=3,p2=1
  assert(g.handCount('p0') === 2, `ters kaydırma p0=2 bekleniyor, oldu ${g.handCount('p0')}`);
  assert(g.handCount('p1') === 3, `ters kaydırma p1=3 bekleniyor, oldu ${g.handCount('p1')}`);
  assert(g.handCount('p2') === 1, `ters kaydırma p2=1 bekleniyor, oldu ${g.handCount('p2')}`);
}

// --- Test 5: sevenZero KAPALI iken 7/0 sıradan number gibi davranır ---
{
  const order = ['p0', 'p1'];
  const g = new Game(order, rulesForMode(MODE.CLASSIC));
  g.discardPile = [{ id: 'top', color: 'red', type: CARD_TYPE.NUMBER, value: 5 }];
  g.activeColor = 'red';
  g.turnIndex = 0;
  g.hands.set('p0', [num('red', 7, 'c7'), num('blue', 3, 'a')]);
  g.hands.set('p1', [num('green', 2, 'e')]);
  const res = g.playCard('p0', 'c7'); // targetId yok ama kural kapalı → hata olmamalı
  assert(!res.error, 'sevenZero kapalıyken 7 targetId olmadan oynanmalı: ' + (res.error || ''));
  assert(g.handCount('p1') === 1, 'kapalı kural: p1 eli değişmemeli');
  assert(!res.events.some((e) => e.type === 'handSwapped'), 'kapalıyken handSwapped olmamalı');
}

console.log(`\n7-0 testleri: ${passed} geçti, ${failed} kaldı`);
process.exit(failed ? 1 : 0);
