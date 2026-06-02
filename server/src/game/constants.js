export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

// Oda 0 bağlı oyuncuya düşünce kaç ms sonra temizlensin.
export const ROOM_TTL_MS = 5 * 60 * 1000;

// Sırası gelen bağlantısız oyuncu kaç ms sonra otomatik çek+pas yapsın.
export const DISCONNECT_TURN_TIMEOUT_MS = 8 * 1000;

// Blitz modu sıra-süresi için izinli aralık (modeConfig.turnTimerMs clamp'i).
export const MIN_TURN_TIMER_MS = 5 * 1000;
export const MAX_TURN_TIMER_MS = 30 * 1000;

// --- Kötüye kullanım / DoS limitleri ---
// Sunucuda aynı anda en fazla kaç oda olabilir (RAM koruması).
export const MAX_ROOMS = 500;
// Tek bir bağlantının (socket) açabileceği maksimum oda sayısı.
export const MAX_ROOMS_PER_SOCKET = 5;
// Bir soket için kayan pencerede (RATE_WINDOW_MS) izinli maksimum mesaj sayısı.
export const RATE_LIMIT_MAX = 60;
export const RATE_WINDOW_MS = 10 * 1000;
