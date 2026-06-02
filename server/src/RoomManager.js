import { Room, nextCode } from './Room.js';
import { ROOM_TTL_MS, MAX_ROOMS } from './game/constants.js';

/** Tüm odaları RAM'de tutar; kod üretimi, oyuncu→oda eşlemesi, TTL temizliği. */
export class RoomManager {
  constructor() {
    /** @type {Map<string, Room>} code -> Room */
    this.rooms = new Map();
    /** @type {Map<string, string>} playerId -> roomCode */
    this.playerRoom = new Map();
  }

  createRoom(ownerId) {
    if (this.rooms.size >= MAX_ROOMS) return null; // RAM koruması: sunucu dolu
    let code = nextCode();
    while (this.rooms.has(code)) code = nextCode();
    const room = new Room(code, ownerId);
    this.rooms.set(code, room);
    this.playerRoom.set(ownerId, code);
    return room;
  }

  getRoom(code) {
    return this.rooms.get(code) || null;
  }

  roomOfPlayer(playerId) {
    const code = this.playerRoom.get(playerId);
    return code ? this.rooms.get(code) || null : null;
  }

  bindPlayer(playerId, code) {
    this.playerRoom.set(playerId, code);
  }

  unbindPlayer(playerId) {
    this.playerRoom.delete(playerId);
  }

  deleteRoom(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    for (const id of room.players.keys()) this.playerRoom.delete(id);
    if (room.emptyTimer) clearTimeout(room.emptyTimer);
    this.rooms.delete(code);
  }

  /** Oda bağlı oyuncusuz kaldıysa TTL sonrası temizlenmek üzere işaretle. */
  scheduleCleanup(code) {
    const room = this.rooms.get(code);
    if (!room) return;
    const anyConnected = [...room.players.values()].some((p) => p.connected);
    if (anyConnected) {
      if (room.emptyTimer) { clearTimeout(room.emptyTimer); room.emptyTimer = null; }
      return;
    }
    if (room.emptyTimer) return;
    room.emptyTimer = setTimeout(() => this.deleteRoom(code), ROOM_TTL_MS);
  }
}
