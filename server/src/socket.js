import { randomUUID } from 'node:crypto';
import { C2S, S2C, PHASE, MODE } from '../../shared/events.js';
import { roomView, gameView, voteView } from './view.js';
import { RoomManager } from './RoomManager.js';
import {
  DISCONNECT_TURN_TIMEOUT_MS,
  MAX_ROOMS_PER_SOCKET,
  RATE_LIMIT_MAX,
  RATE_WINDOW_MS,
} from './game/constants.js';

const EMOTES = ['👍', '😂', '😮', '😡', '🎉', '😢'];

const mgr = new RoomManager();

/** Disconnect-timeout timer'ları: roomCode -> timeout */
const autoTurnTimers = new Map();

/**
 * Soket başına basit kayan-pencere rate limit. Aşan olay sessizce düşürülür
 * (kötüye kullanım/flood'a karşı RAM ve CPU koruması).
 */
function allow(socket) {
  const now = Date.now();
  const rl = socket.data._rl || (socket.data._rl = { count: 0, reset: now + RATE_WINDOW_MS });
  if (now > rl.reset) { rl.count = 0; rl.reset = now + RATE_WINDOW_MS; }
  if (rl.count >= RATE_LIMIT_MAX) return false;
  rl.count++;
  return true;
}

/** Bir handler'ı rate-limit ile sar. Limit aşılırsa ack'e hata döner. */
function guard(socket, handler) {
  return (...args) => {
    if (!allow(socket)) {
      const ack = typeof args[args.length - 1] === 'function' ? args[args.length - 1] : null;
      ack?.({ error: 'Çok fazla istek. Lütfen yavaşlayın.' });
      return;
    }
    return handler(...args);
  };
}

export function registerSocket(io) {
  io.on('connection', (socket) => {
    // socket.data.playerId, socket.data.roomCode bağlantı boyunca tutulur.
    socket.data.roomsCreated = 0; // bu soketin açtığı oda sayısı (abuse limiti)

    socket.on(C2S.ROOM_CREATE, guard(socket, ({ nickname, avatar }, ack) => {
      if (socket.data.roomsCreated >= MAX_ROOMS_PER_SOCKET) {
        return ack?.({ error: 'Çok fazla oda oluşturdunuz.' });
      }
      const playerId = randomUUID();
      const room = mgr.createRoom(playerId);
      if (!room) return ack?.({ error: 'Sunucu dolu, lütfen sonra deneyin.' });
      room.addPlayer(playerId, sanitizeName(nickname), socket.id, avatar);
      socket.data.roomsCreated++;
      joinSocket(socket, room.code, playerId);
      ack?.({ ok: true, roomCode: room.code, playerId });
      broadcastRoom(io, room);
    }));

    socket.on(C2S.ROOM_JOIN, guard(socket, ({ roomCode, nickname, avatar }, ack) => {
      const room = mgr.getRoom(normalizeCode(roomCode));
      if (!room) return ack?.({ error: 'Oda bulunamadı.' });
      const playerId = randomUUID();
      const res = room.addPlayer(playerId, sanitizeName(nickname), socket.id, avatar);
      if (res.error) return ack?.({ error: res.error });
      mgr.bindPlayer(playerId, room.code);
      joinSocket(socket, room.code, playerId);
      ack?.({ ok: true, roomCode: room.code, playerId });
      broadcastRoom(io, room);
    }));

    socket.on(C2S.ROOM_REJOIN, guard(socket, ({ roomCode, playerId }, ack) => {
      const room = mgr.getRoom(normalizeCode(roomCode));
      if (!room || !room.players.has(playerId)) {
        return ack?.({ error: 'Oturum bulunamadı.' });
      }
      const p = room.players.get(playerId);
      p.socketId = socket.id;
      p.connected = true;
      mgr.bindPlayer(playerId, room.code);
      joinSocket(socket, room.code, playerId);
      mgr.scheduleCleanup(room.code);
      ack?.({ ok: true, roomCode: room.code, playerId });
      broadcastRoom(io, room);
      // Faza göre güncel oyun/oylama durumunu da geri gönder (el kaybolmasın).
      if (room.phase === PHASE.PLAYING) broadcastGame(io, room);
      if (room.phase === PHASE.VOTING) broadcastVote(io, room);
    }));

    socket.on(C2S.ROOM_LEAVE, guard(socket, () => handleLeave(io, socket)));

    socket.on(C2S.LOBBY_SET_MODE, guard(socket, ({ mode }) => {
      const { room, playerId } = ctx(socket);
      if (!room || playerId !== room.ownerId) return err(socket, 'Yetkiniz yok.');
      const res = room.setMode(mode);
      if (res.error) return err(socket, res.error);
      broadcastRoom(io, room);
    }));

    socket.on(C2S.LOBBY_SET_CONFIG, guard(socket, ({ patch }) => {
      const { room, playerId } = ctx(socket);
      if (!room || playerId !== room.ownerId) return err(socket, 'Yetkiniz yok.');
      const res = room.setConfig(patch);
      if (res.error) return err(socket, res.error);
      broadcastRoom(io, room);
    }));

    socket.on(C2S.LOBBY_SET_TEAM, guard(socket, ({ teamId, targetId }) => {
      const { room, playerId } = ctx(socket);
      if (!room) return;
      // targetId verilmezse oyuncu kendi takımını değiştirir.
      const res = room.setTeam(playerId, targetId || playerId, teamId);
      if (res.error) return err(socket, res.error);
      broadcastRoom(io, room);
    }));

    socket.on(C2S.LOBBY_START, guard(socket, () => {
      const { room, playerId } = ctx(socket);
      if (!room || playerId !== room.ownerId) return err(socket, 'Yetkiniz yok.');
      const res = room.start();
      if (res.error) return err(socket, res.error);
      broadcastRoom(io, room);
      if (room.phase === PHASE.VOTING) broadcastVote(io, room);
      if (room.phase === PHASE.PLAYING) { scheduleAutoTurn(io, room); broadcastGame(io, room); }
    }));

    socket.on(C2S.VOTE_CAST, guard(socket, ({ ruleId, value }) => {
      const { room, playerId } = ctx(socket);
      if (!room) return;
      const res = room.castVote(playerId, ruleId, value);
      if (res.error) return err(socket, res.error);
      broadcastVote(io, room);
      if (res.done) {
        io.to(room.code).emit(S2C.VOTE_RESULT, { enabledRules: res.enabledRules });
        broadcastRoom(io, room);
        scheduleAutoTurn(io, room);
        broadcastGame(io, room);
      }
    }));

    socket.on(C2S.GAME_PLAY_CARD, guard(socket, ({ cardId, chosenColor, targetId, giftCardId }) => {
      const { room, playerId } = ctx(socket);
      if (!room?.game) return;
      // targetId: P2 (7-0 el takası) ve P5 (hediye) hedefi. giftCardId: P5 verilecek kart.
      const res = room.game.playCard(playerId, cardId, chosenColor, targetId, giftCardId);
      handleGameResult(io, room, socket, res);
    }));

    socket.on(C2S.GAME_DRAW_CARD, guard(socket, () => {
      const { room, playerId } = ctx(socket);
      if (!room?.game) return;
      const res = room.game.drawCard(playerId);
      handleGameResult(io, room, socket, res);
    }));

    socket.on(C2S.GAME_PASS_TURN, guard(socket, () => {
      const { room, playerId } = ctx(socket);
      if (!room?.game) return;
      const res = room.game.passTurn(playerId);
      handleGameResult(io, room, socket, res);
    }));

    socket.on(C2S.GAME_CALL_UNO, guard(socket, () => {
      const { room, playerId } = ctx(socket);
      if (!room?.game) return;
      const res = room.game.callUno(playerId);
      if (res.error) return err(socket, res.error);
      emitGameEvents(io, room, res.events);
      broadcastGame(io, room);
    }));

    socket.on(C2S.GAME_CATCH_UNO, guard(socket, ({ targetId }) => {
      const { room, playerId } = ctx(socket);
      if (!room?.game) return;
      const res = room.game.catchUno(playerId, targetId);
      if (res.error) return err(socket, res.error);
      emitGameEvents(io, room, res.events);
      broadcastGame(io, room);
    }));

    socket.on(C2S.GAME_NEXT_ROUND, guard(socket, () => {
      const { room, playerId } = ctx(socket);
      if (!room || playerId !== room.ownerId) return err(socket, 'Yetkiniz yok.');
      const res = room.nextRound();
      if (res.error) return err(socket, res.error);
      broadcastRoom(io, room);
      scheduleAutoTurn(io, room);
      broadcastGame(io, room);
    }));

    socket.on(C2S.GAME_EMOTE, guard(socket, ({ emote }) => {
      const { room, playerId } = ctx(socket);
      if (!room || !EMOTES.includes(emote)) return;
      io.to(room.code).emit(S2C.GAME_EVENT, { type: 'emote', playerId, emote });
    }));

    socket.on(C2S.GAME_RESTART, guard(socket, () => {
      const { room, playerId } = ctx(socket);
      if (!room || playerId !== room.ownerId) return err(socket, 'Yetkiniz yok.');
      const res = room.restart();
      if (res.error) return err(socket, res.error);
      broadcastRoom(io, room);
    }));

    socket.on('disconnect', () => handleDisconnect(io, socket));
  });
}

// ---- yardımcılar ----

function ctx(socket) {
  const code = socket.data.roomCode;
  const playerId = socket.data.playerId;
  return { room: code ? mgr.getRoom(code) : null, playerId };
}

function joinSocket(socket, code, playerId) {
  socket.data.roomCode = code;
  socket.data.playerId = playerId;
  socket.join(code);
}

function handleGameResult(io, room, socket, res) {
  if (res.error) return err(socket, res.error);
  emitGameEvents(io, room, res.events);
  if (res.won || room.game.winnerId) {
    handleWin(io, room);
    return;
  }
  // turnDeadline taze serialize olsun diye önce scheduleAutoTurn, sonra broadcastGame.
  scheduleAutoTurn(io, room);
  broadcastGame(io, room);
}

/**
 * Bir el kazanıldı. Skor modunda turnuva sürüyorsa ROUND_OVER + BETWEEN_ROUNDS,
 * aksi halde (diğer modlar veya turnuva bitti) GAME_OVER yayınlar.
 */
function handleWin(io, room) {
  const winnerId = room.game.winnerId;
  const winnerName = room.players.get(winnerId)?.name;

  if (room.mode === MODE.SCORE) {
    const { done, roundPoints } = room.finishRound(); // FINISHED | BETWEEN_ROUNDS
    const scores = scoreStandings(room);
    if (!done) {
      io.to(room.code).emit(S2C.ROUND_OVER, {
        roundNumber: room.roundNumber,
        winnerId,
        winnerName,
        roundPoints,
        scores,
        winBy: room.modeConfig.winBy,
        targetScore: room.modeConfig.targetScore,
        totalRounds: room.modeConfig.totalRounds,
      });
      broadcastRoom(io, room);
      return;
    }
    // Turnuva bitti → kümülatif skora göre sıralı GAME_OVER.
    io.to(room.code).emit(S2C.GAME_OVER, {
      winnerId: scores[0]?.id ?? winnerId,
      winnerName: scores[0]?.name ?? winnerName,
      standings: scores.map((s) => ({ id: s.id, name: s.name, score: s.score })),
      scores,
    });
    broadcastRoom(io, room);
    broadcastGame(io, room);
    return;
  }

  // Diğer modlar: kalan kart sayısına göre sıralı GAME_OVER (mevcut davranış).
  room.finish();
  const standings = [...room.order]
    .map((id) => ({
      id, name: room.players.get(id).name, handCount: room.game.handCount(id),
      team: room.teams?.get(id) ?? null, // P4
    }))
    .sort((a, b) => a.handCount - b.handCount);

  // P4: eşli modda bitiren oyuncunun TAKIMI kazanır; takım üyelerini de gönder.
  let teamPayload = {};
  if (room.mode === MODE.TEAM) {
    const winningTeam = room.teams.get(winnerId) ?? null;
    const teamMembers = room.order
      .filter((id) => room.teams.get(id) === winningTeam)
      .map((id) => ({ id, name: room.players.get(id).name }));
    teamPayload = { winningTeam, teamMembers };
  }
  io.to(room.code).emit(S2C.GAME_OVER, { winnerId, winnerName, standings, ...teamPayload });
  broadcastRoom(io, room);
  broadcastGame(io, room);
}

/** Skor modu kümülatif tablo (azalan). */
function scoreStandings(room) {
  return [...room.order]
    .map((id) => ({ id, name: room.players.get(id)?.name, score: room.scores.get(id) || 0 }))
    .sort((a, b) => b.score - a.score);
}

function emitGameEvents(io, room, events) {
  for (const e of events || []) io.to(room.code).emit(S2C.GAME_EVENT, e);
}

function broadcastRoom(io, room) {
  io.to(room.code).emit(S2C.ROOM_STATE, roomView(room));
}

/** Oyun görünümü kişiye özel: her sokete kendi eli gönderilir. */
function broadcastGame(io, room) {
  if (!room.game) return;
  for (const id of room.order) {
    const p = room.players.get(id);
    if (p?.socketId) io.to(p.socketId).emit(S2C.GAME_STATE, gameView(room, id));
  }
}

function broadcastVote(io, room) {
  for (const id of room.order) {
    const p = room.players.get(id);
    if (p?.socketId) io.to(p.socketId).emit(S2C.VOTE_STATE, voteView(room, id));
  }
}

function err(socket, message, code = 'ERR') {
  socket.emit(S2C.ROOM_ERROR, { code, message });
}

/**
 * Sırası gelen oyuncu için otomatik-oynama süresini belirler.
 * - Bağlantısız oyuncu: her zaman DISCONNECT_TURN_TIMEOUT_MS (mevcut davranış).
 * - Bağlı + Blitz modu: modeConfig.turnTimerMs (süre dolunca otomatik çek+pas).
 * - Bağlı + diğer modlar: null (otomatik tur yok).
 */
function turnTimeoutFor(room, player) {
  if (!player?.connected) return DISCONNECT_TURN_TIMEOUT_MS;
  if (room.mode === MODE.BLITZ) return room.modeConfig.turnTimerMs || 10000;
  return null;
}

/** Sıradaki oyuncu için otomatik-oynama timer'ını (tek timer) kurar + turnDeadline'ı set eder. */
function scheduleAutoTurn(io, room) {
  const prev = autoTurnTimers.get(room.code);
  if (prev) { clearTimeout(prev); autoTurnTimers.delete(room.code); }
  if ((room.phase !== PHASE.PLAYING) || !room.game) {
    if (room.game) room.game.turnDeadline = null;
    return;
  }
  const curId = room.game.currentPlayerId;
  const p = room.players.get(curId);
  const timeout = turnTimeoutFor(room, p);
  if (timeout == null) { room.game.turnDeadline = null; return; }

  room.game.turnDeadline = Date.now() + timeout;
  const t = setTimeout(() => {
    autoTurnTimers.delete(room.code);
    if (room.phase !== PHASE.PLAYING || room.game?.currentPlayerId !== curId) return;
    const res = room.game.autoPlay(curId);
    emitGameEvents(io, room, res.events);
    if (room.game.winnerId) {
      handleWin(io, room);
      return;
    }
    scheduleAutoTurn(io, room);
    broadcastGame(io, room);
    broadcastRoom(io, room);
  }, timeout);
  autoTurnTimers.set(room.code, t);
}

function handleDisconnect(io, socket) {
  const { room, playerId } = ctx(socket);
  if (!room || !playerId) return;
  const p = room.players.get(playerId);
  if (!p) return;

  // Lobi / bitmiş oyunda: odadan düşür. Oyun / eller arası: koltuğu (ve skoru) koru.
  if (room.phase === PHASE.LOBBY || room.phase === PHASE.FINISHED) {
    room.removePlayer(playerId);
    mgr.unbindPlayer(playerId);
    if (room.order.length === 0) { mgr.deleteRoom(room.code); return; }
  } else {
    p.connected = false;
    p.socketId = null;
  }
  broadcastRoom(io, room);
  mgr.scheduleCleanup(room.code);
  scheduleAutoTurn(io, room);
}

function handleLeave(io, socket) {
  const { room, playerId } = ctx(socket);
  if (!room || !playerId) return;
  room.removePlayer(playerId);
  mgr.unbindPlayer(playerId);
  socket.leave(room.code);
  socket.data.roomCode = null;
  if (room.order.length === 0) { mgr.deleteRoom(room.code); return; }
  broadcastRoom(io, room);
  if (room.game) broadcastGame(io, room);
  scheduleAutoTurn(io, room);
}

function sanitizeName(name) {
  return (String(name || '').trim().slice(0, 16)) || 'Oyuncu';
}

function normalizeCode(code) {
  return String(code || '').trim().toUpperCase();
}
