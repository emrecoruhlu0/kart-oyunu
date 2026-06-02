import { io } from 'socket.io-client';

// Same-origin: dev'de Vite proxy /socket.io'yu 3000'e yönlendirir; prod'da aynı sunucu.
export const socket = io({ autoConnect: true });

// İstemci tarafı kalıcı oturum: oda kodu + playerId (reconnect/rejoin için).
const KEY = 'kart-oyunu-session';

export function saveSession(roomCode, playerId) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ roomCode, playerId }));
  } catch {}
}

export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}

export function clearSession() {
  try { localStorage.removeItem(KEY); } catch {}
}
