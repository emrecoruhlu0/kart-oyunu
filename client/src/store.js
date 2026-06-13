import { useEffect, useReducer, useRef } from 'react';
import { S2C } from '../../shared/events.js';
import { socket, saveSession, loadSession, clearSession } from './socket.js';
import { playSound, speakUno, crowd, isSoundEnabled, setEnabled } from './sound.js';

const initial = {
  connected: false,
  playerId: null,
  roomCode: null,
  room: null,      // roomView (faz, oyuncular, sahip, mod, modeConfig, scores)
  game: null,      // gameView (kişisel)
  vote: null,      // voteView
  gameOver: null,  // { winnerId, winnerName, standings, scores? }
  roundOver: null, // Skor modu el özeti { roundNumber, winnerId, roundPoints, scores, ... }
  toasts: [],      // [{ id, text }]
  soundOn: isSoundEnabled(),
  error: null,
};

function reducer(state, action) {
  switch (action.type) {
    case 'connected': return { ...state, connected: action.value };
    case 'session': return { ...state, playerId: action.playerId, roomCode: action.roomCode };
    case 'room': return { ...state, room: action.room };
    case 'game': return { ...state, game: action.game };
    case 'vote': return { ...state, vote: action.vote };
    case 'gameOver': return { ...state, gameOver: action.payload, roundOver: null };
    case 'roundOver': return { ...state, roundOver: action.payload };
    case 'sound': return { ...state, soundOn: action.value };
    case 'error': return { ...state, error: action.message };
    case 'clearError': return { ...state, error: null };
    case 'toast': return { ...state, toasts: [...state.toasts, action.toast].slice(-4) };
    case 'untoast': return { ...state, toasts: state.toasts.filter((t) => t.id !== action.id) };
    case 'reset':
      return { ...initial, connected: state.connected };
    default: return state;
  }
}

let toastSeq = 0;

export function useGameStore() {
  const [state, dispatch] = useReducer(reducer, initial);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const onConnect = () => {
      dispatch({ type: 'connected', value: true });
      // Reconnect: kayıtlı oturum varsa aynı koltuğa dön.
      const sess = loadSession();
      if (sess?.roomCode && sess?.playerId) {
        socket.emit('room:rejoin', sess, (res) => {
          if (res?.ok) {
            dispatch({ type: 'session', playerId: res.playerId, roomCode: res.roomCode });
          } else {
            clearSession();
          }
        });
      }
    };
    const onDisconnect = () => dispatch({ type: 'connected', value: false });

    const onRoom = (room) => dispatch({ type: 'room', room });
    const onGame = (game) => dispatch({ type: 'game', game });
    const onVote = (vote) => dispatch({ type: 'vote', vote });
    const onError = ({ message }) => {
      dispatch({ type: 'error', message });
      setTimeout(() => dispatch({ type: 'clearError' }), 2500);
    };
    const onOver = (payload) => dispatch({ type: 'gameOver', payload });
    const onRoundOver = (payload) => dispatch({ type: 'roundOver', payload });
    const onEvent = (e) => {
      playEventSound(e, stateRef.current);
      const text = describeEvent(e, stateRef.current);
      if (!text) return;
      const id = ++toastSeq;
      dispatch({ type: 'toast', toast: { id, text } });
      setTimeout(() => dispatch({ type: 'untoast', id }), 3000);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(S2C.ROOM_STATE, onRoom);
    socket.on(S2C.GAME_STATE, onGame);
    socket.on(S2C.VOTE_STATE, onVote);
    socket.on(S2C.ROOM_ERROR, onError);
    socket.on(S2C.GAME_OVER, onOver);
    socket.on(S2C.ROUND_OVER, onRoundOver);
    socket.on(S2C.GAME_EVENT, onEvent);
    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(S2C.ROOM_STATE, onRoom);
      socket.off(S2C.GAME_STATE, onGame);
      socket.off(S2C.VOTE_STATE, onVote);
      socket.off(S2C.ROOM_ERROR, onError);
      socket.off(S2C.GAME_OVER, onOver);
      socket.off(S2C.ROUND_OVER, onRoundOver);
      socket.off(S2C.GAME_EVENT, onEvent);
    };
  }, []);

  // --- aksiyonlar ---
  const actions = {
    toast(text) {
      const id = ++toastSeq;
      dispatch({ type: 'toast', toast: { id, text } });
      setTimeout(() => dispatch({ type: 'untoast', id }), 3000);
    },
    createRoom(nickname, avatar) {
      socket.emit('room:create', { nickname, avatar }, (res) => {
        if (res?.ok) {
          saveSession(res.roomCode, res.playerId);
          dispatch({ type: 'session', playerId: res.playerId, roomCode: res.roomCode });
        } else dispatch({ type: 'error', message: res?.error || 'Hata' });
      });
    },
    joinRoom(roomCode, nickname, avatar) {
      socket.emit('room:join', { roomCode, nickname, avatar }, (res) => {
        if (res?.ok) {
          saveSession(res.roomCode, res.playerId);
          dispatch({ type: 'session', playerId: res.playerId, roomCode: res.roomCode });
        } else dispatch({ type: 'error', message: res?.error || 'Oda bulunamadı.' });
      });
    },
    setMode(mode) { socket.emit('lobby:setMode', { mode }); },
    setConfig(patch) { socket.emit('lobby:setConfig', { patch }); },
    // P4: eşli mod takım seçimi. targetId verilmezse oyuncu kendi takımını değiştirir (owner herkesi).
    setTeam(teamId, targetId) { socket.emit('lobby:setTeam', { teamId, targetId }); },
    startGame() { socket.emit('lobby:start'); },
    castVote(ruleId, value) { socket.emit('vote:cast', { ruleId, value }); },
    // P2: targetId — 7 ile el takası hedefi / P5 hediye-nişancı hedefi.
    // P5: giftCardId — hediye kartıyla verilecek elindeki kartın id'si.
    playCard(cardId, chosenColor, targetId, giftCardId) {
      socket.emit('game:playCard', { cardId, chosenColor, targetId, giftCardId });
    },
    drawCard() { socket.emit('game:drawCard'); },
    passTurn() { socket.emit('game:passTurn'); },
    callUno() { socket.emit('game:callUno'); },
    catchUno(targetId) { socket.emit('game:catchUno', { targetId }); },
    sendEmote(emote) { socket.emit('game:emote', { emote }); },
    nextRound() { socket.emit('game:nextRound'); dispatch({ type: 'roundOver', payload: null }); },
    restart() { socket.emit('game:restart'); dispatch({ type: 'gameOver', payload: null }); },
    toggleSound() {
      const next = !isSoundEnabled();
      setEnabled(next);
      dispatch({ type: 'sound', value: next });
    },
    leave() {
      socket.emit('room:leave');
      clearSession();
      dispatch({ type: 'reset' });
    },
  };

  return { state, actions };
}

const NAMES = {};
function nameOf(state, id) {
  const p = state.game?.players?.find((x) => x.id === id) ||
            state.room?.players?.find((x) => x.id === id);
  return p?.name || 'Biri';
}

function describeEvent(e, state) {
  const who = nameOf(state, e.playerId);
  switch (e.type) {
    case 'skipped': return 'Sıra atlandı';
    case 'reversed': return 'Yön değişti';
    case 'colorChanged': return `Renk: ${trColor(e.color)}`;
    case 'drewCards':
      return e.forced ? `${who} ${e.count} kart çekti (ceza)` : `${who} kart çekti`;
    case 'unoCalled': return `${who}: UNO!`;
    case 'unoPenalty': return `${who} UNO demedi → +${e.count}`;
    case 'unoCaught': {
      const target = nameOf(state, e.targetId);
      const catcher = nameOf(state, e.catcherId);
      return `${catcher}, ${target}'i yakaladı → +${e.count}`;
    }
    case 'handSwapped': return 'Eller takas edildi';
    case 'handsRotated': return 'Eller kaydırıldı';
    case 'bombPlayed': return '💣 Bomba! Herkes +1 çekti';
    case 'shieldPlayed': return `${who} kalkan koydu 🛡️`;
    case 'shieldBlocked': return `${who} kalkanla cezayı engelledi`;
    case 'giftGiven': return `${who} hediye verdi 🎁`;
    case 'skipAll': return '🎯 Herkes atlandı!';
    case 'doublePlay': return `${who} çift oynadı 🌀`;
    default: return null;
  }
}

/**
 * Oyun olaylarını seslere eşler. cardPlayed'de kalabalık tepkisi pendingDraw
 * birikimiyle yükselir (+2 üstüne +4 = daha gür "aah").
 */
function playEventSound(e, state) {
  switch (e.type) {
    case 'cardPlayed': {
      playSound('play');
      const pd = Number(e.pendingDraw) || 0;
      if (pd > 0) crowd(Math.min(1, 0.35 + pd * 0.12));
      else crowd(0.3);
      break;
    }
    case 'drewCards':
      playSound('draw', { volume: e.forced ? 1 : 0.7 });
      if (e.forced && e.count >= 4) crowd(Math.min(1, 0.5 + e.count * 0.05));
      break;
    case 'unoCalled':
      speakUno();
      break;
    case 'unoPenalty':
    case 'unoCaught':
      crowd(0.7);
      break;
    case 'bombPlayed':
      playSound('bomb', { volume: 0.9 });
      crowd(0.6);
      break;
    case 'shieldPlayed':
      playSound('shield', { volume: 0.85 });
      break;
    case 'shieldBlocked':
      playSound('shield', { volume: 0.7, rate: 1.15 });
      break;
    case 'giftGiven':
      playSound('gift', { volume: 0.85 });
      break;
    case 'skipAll':
      playSound('skipall', { volume: 0.85 });
      crowd(0.5);
      break;
    case 'doublePlay':
      playSound('double', { volume: 0.85 });
      break;
    default:
      break;
  }
}

function trColor(c) {
  return { red: 'Kırmızı', green: 'Yeşil', blue: 'Mavi', yellow: 'Sarı' }[c] || c;
}
