// Socket.IO event isim sabitleri — hem client hem server bunu import eder.
// Tek kaynak: typo'ları derleme dışı yakalamak için string literal yerine sabit kullan.

export const C2S = {
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_REJOIN: 'room:rejoin',
  ROOM_LEAVE: 'room:leave',
  LOBBY_SET_MODE: 'lobby:setMode',
  LOBBY_SET_CONFIG: 'lobby:setConfig', // Blitz süresi / Skor hedefi (owner-only)
  LOBBY_START: 'lobby:start',
  VOTE_CAST: 'vote:cast',
  GAME_PLAY_CARD: 'game:playCard',
  GAME_DRAW_CARD: 'game:drawCard',
  GAME_PASS_TURN: 'game:passTurn',
  GAME_CALL_UNO: 'game:callUno',
  GAME_NEXT_ROUND: 'game:nextRound', // Skor modu: sonraki el (owner-only)
  GAME_EMOTE: 'game:emote',          // hızlı reaksiyon
  GAME_RESTART: 'game:restart',
};

export const S2C = {
  ROOM_STATE: 'room:state',
  ROOM_ERROR: 'room:error',
  VOTE_STATE: 'vote:state',
  VOTE_RESULT: 'vote:result',
  GAME_STATE: 'game:state',
  GAME_EVENT: 'game:event',
  ROUND_OVER: 'round:over', // Skor modu: el bitti, turnuva sürüyor
  GAME_OVER: 'game:over',
};

// Oyun fazları (Room.phase)
export const PHASE = {
  LOBBY: 'LOBBY',
  VOTING: 'VOTING',
  PLAYING: 'PLAYING',
  BETWEEN_ROUNDS: 'BETWEEN_ROUNDS', // Skor modunda eller arası özet ekranı
  FINISHED: 'FINISHED',
};

// Oda modları
export const MODE = {
  CLASSIC: 'classic',
  CUSTOM: 'custom',
  QUICK: 'quick',
  CHAOS: 'chaos',
  BLITZ: 'blitz',
  SCORE: 'score',
};

// Kart renkleri ve tipleri
export const COLORS = ['red', 'green', 'blue', 'yellow'];
export const WILD = 'wild';

export const CARD_TYPE = {
  NUMBER: 'number',
  SKIP: 'skip',
  REVERSE: 'reverse',
  DRAW2: 'draw2',
  WILD: 'wild',
  WILD4: 'wild4',
};

// game:event tipleri (toast/animasyon için)
export const GAME_EVENT = {
  CARD_PLAYED: 'cardPlayed',
  COLOR_CHANGED: 'colorChanged',
  DREW_CARDS: 'drewCards',
  SKIPPED: 'skipped',
  REVERSED: 'reversed',
  UNO_CALLED: 'unoCalled',
  UNO_PENALTY: 'unoPenalty',
  EMOTE: 'emote',
};
