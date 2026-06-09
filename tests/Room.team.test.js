import { describe, it, expect } from 'vitest';
import { Room } from '../server/src/Room.js';
import { MODE, PHASE } from '../shared/events.js';

function makeRoom(n) {
  const ids = Array.from({ length: n }, (_, i) => `p${i}`);
  const room = new Room('TEST', ids[0]);
  ids.forEach((id, i) => room.addPlayer(id, `Oyuncu${i}`, `sock${i}`, null));
  return { room, ids };
}

describe('Room TEAM 3v3', () => {
  it('6 oyuncu ile 3v3 başlatılabilir', () => {
    const { room } = makeRoom(6);
    room.setMode(MODE.TEAM);
    room.setConfig({ teamSize: 3 });
    const res = room.start();
    expect(res.ok).toBe(true);
    expect(room.phase).toBe(PHASE.PLAYING);
    expect(room.order.length).toBe(6);
  });

  it('5 oyuncu ile 3v3 başlatılamaz', () => {
    const { room } = makeRoom(5);
    room.setMode(MODE.TEAM);
    room.setConfig({ teamSize: 3 });
    const res = room.start();
    expect(res.error).toMatch(/6 oyuncu/);
    expect(room.phase).toBe(PHASE.LOBBY);
  });

  it('4 oyuncu ile 2v2 başlatılabilir', () => {
    const { room } = makeRoom(4);
    room.setMode(MODE.TEAM);
    room.setConfig({ teamSize: 2 });
    const res = room.start();
    expect(res.ok).toBe(true);
    expect(room.phase).toBe(PHASE.PLAYING);
  });
});
