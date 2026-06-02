// P4 Eşli (2v2) mod — sunucu mantığı için soketsiz uçtan uca test.
// Çalıştır: node scripts/team-e2e.mjs
// Room'u doğrudan sürer: takım atama, çapraz oturma, başlatma doğrulaması,
// setTeam ve "bir oyuncu bitirince takımı kazanır" payload mantığını assert eder.

import assert from 'node:assert/strict';
import { Room } from '../server/src/Room.js';
import { MODE, PHASE } from '../shared/events.js';

let passed = 0;
const ok = (label) => { passed++; console.log(`  ✓ ${label}`); };

function makeRoom(n) {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  const room = new Room('TEST', ids[0]);
  ids.forEach((id, i) => room.addPlayer(id, `Oyuncu${i}`, `sock${i}`, null));
  return { room, ids };
}

// 1) Takıma geçince dengeli otomatik atama.
{
  const { room, ids } = makeRoom(4);
  const res = room.setMode(MODE.TEAM);
  assert.equal(res.ok, true);
  const t0 = ids.filter((id) => room.teams.get(id) === 0).length;
  const t1 = ids.filter((id) => room.teams.get(id) === 1).length;
  assert.equal(t0, 2);
  assert.equal(t1, 2);
  ok('setMode(TEAM) → 4 oyuncu 2-2 dengeli atanır');
}

// 2) Çapraz oturma A-B-A-B üretir.
{
  const { room } = makeRoom(4);
  room.setMode(MODE.TEAM);
  room.assignTeams(); // 0,1,0,1
  const seating = room.buildSeatingOrder();
  const teamSeq = seating.map((id) => room.teams.get(id));
  assert.deepEqual(teamSeq, [0, 1, 0, 1], 'oturma takım dizisi çapraz olmalı');
  ok('buildSeatingOrder() → A-B-A-B (sıra hep rakibe geçer)');
}

// 3) Tek sayı / <4 oyuncu ile başlatma reddedilir.
{
  const { room } = makeRoom(3);
  room.setMode(MODE.TEAM);
  const res = room.start();
  assert.ok(res.error, '3 oyuncu ile başlatma hata vermeli');
  assert.equal(room.phase, PHASE.LOBBY);
  ok('start() 3 oyuncu (tek) → hata, lobide kalır');
}

// 4) 4 oyuncu ile başarılı başlatma + order çapraz dizilir.
{
  const { room } = makeRoom(4);
  room.setMode(MODE.TEAM);
  const res = room.start();
  assert.equal(res.ok, true);
  assert.equal(room.phase, PHASE.PLAYING);
  const teamSeq = room.order.map((id) => room.teams.get(id));
  assert.deepEqual(teamSeq, [0, 1, 0, 1]);
  assert.ok(room.game, 'Game kuruldu');
  ok('start() 4 oyuncu → PLAYING, order çapraz, Game kuruldu');
}

// 5) setTeam: oyuncu kendi takımını, owner herkesinkini değiştirir; yabancı edemez.
{
  const { room, ids } = makeRoom(4);
  room.setMode(MODE.TEAM);
  // p1 kendini 0'a alsın
  assert.equal(room.setTeam(ids[1], ids[1], 0).ok, true);
  assert.equal(room.teams.get(ids[1]), 0);
  // owner (p0) p2'yi 1'e alsın
  assert.equal(room.setTeam(ids[0], ids[2], 1).ok, true);
  assert.equal(room.teams.get(ids[2]), 1);
  // p1 (owner değil) p3'ü değiştiremez
  assert.ok(room.setTeam(ids[1], ids[3], 0).error);
  ok('setTeam: kendi/owner izinli, yabancı reddedilir');
}

// 6) Dengesiz manuel atama → start() otomatik dengeye döner.
{
  const { room, ids } = makeRoom(4);
  room.setMode(MODE.TEAM);
  // Herkesi 0'a topla (dengesiz)
  ids.forEach((id) => room.setTeam(ids[0] /*owner*/, id, 0));
  const res = room.start();
  assert.equal(res.ok, true);
  const t0 = ids.filter((id) => room.teams.get(id) === 0).length;
  assert.equal(t0, 2, 'dengesiz seçim start() ile 2-2 dengeye dönmeli');
  ok('start(): dengesiz manuel atama otomatik dengeye döner');
}

// 7) Kazanan takım mantığı: bitiren oyuncunun takımı + üyeleri.
{
  const { room, ids } = makeRoom(4);
  room.setMode(MODE.TEAM);
  room.start(); // order çapraz, teams 0,1,0,1
  // Bir oyuncuyu yapay olarak kazandır.
  const winnerId = room.order[0];
  room.game.winnerId = winnerId;
  const winningTeam = room.teams.get(winnerId);
  const teamMembers = room.order
    .filter((id) => room.teams.get(id) === winningTeam)
    .map((id) => ({ id, name: room.players.get(id).name }));
  assert.equal(teamMembers.length, 2, 'kazanan takımda 2 üye olmalı');
  assert.ok(teamMembers.some((m) => m.id === winnerId), 'bitiren oyuncu takımda');
  // Partner bitiren değil ama aynı takımdan.
  const partner = teamMembers.find((m) => m.id !== winnerId);
  assert.equal(room.teams.get(partner.id), winningTeam);
  ok('kazanma: bitiren oyuncunun TÜM takımı (2 üye) kazanır');
}

// 8) Moddan çıkınca takım eşlemesi temizlenir.
{
  const { room } = makeRoom(4);
  room.setMode(MODE.TEAM);
  assert.equal(room.teams.size, 4);
  room.setMode(MODE.CLASSIC);
  assert.equal(room.teams.size, 0, 'TEAM dışına çıkınca teams temizlenir');
  ok('setMode(CLASSIC): teams temizlenir');
}

console.log(`\n✅ ${passed} test geçti.`);
