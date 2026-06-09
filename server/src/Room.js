import { PHASE, MODE } from '../../shared/events.js';
import { RULE_DEFS, defaultRules, rulesForMode, MODE_CONFIG_DEFAULTS } from '../../shared/rules.js';
import { sanitizeAvatar } from '../../shared/avatars.js';
import {
  MIN_PLAYERS,
  MAX_PLAYERS,
  MIN_TURN_TIMER_MS,
  MAX_TURN_TIMER_MS,
} from './game/constants.js';
import { Game } from './game/Game.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/** Ayarlı moddaki oylamayı yöneten yardımcı. */
class Voting {
  constructor() {
    this.defs = RULE_DEFS;
    /** ruleId -> (playerId -> oy değeri). bool için boolean, choice için number. */
    /** @type {Map<string, Map<string, boolean|number>>} */
    this.votes = new Map();
    for (const def of this.defs) this.votes.set(def.id, new Map());
  }

  cast(playerId, ruleId, value) {
    const m = this.votes.get(ruleId);
    if (!m) return false;
    m.set(playerId, value);
    return true;
  }

  hasVoted(playerId, ruleId) {
    return this.votes.get(ruleId)?.has(playerId) ?? false;
  }

  /** Bir kuralın anlık oy dağılımı (UI için). */
  tally(ruleId) {
    const def = this.defs.find((d) => d.id === ruleId);
    const m = this.votes.get(ruleId);
    if (def.type === 'bool') {
      let yes = 0, no = 0;
      for (const v of m.values()) v ? yes++ : no++;
      return { yes, no };
    }
    // choice: her seçenek için sayım
    const counts = {};
    for (const ch of def.choices) counts[ch.value] = 0;
    for (const v of m.values()) if (v in counts) counts[v]++;
    return { counts };
  }

  /** Tüm kuralları oylamış oyuncu sayısı. */
  finishedCount(order) {
    return order.filter((pid) =>
      this.defs.every((def) => this.hasVoted(pid, def.id)),
    ).length;
  }

  allVoted(order) {
    return this.finishedCount(order) === order.length;
  }

  /** Çoğunluğa göre kuralları belirler (beraberlik = default). */
  resolve() {
    const result = defaultRules();
    for (const def of this.defs) {
      const m = this.votes.get(def.id);
      if (m.size === 0) continue; // kimse oylamadıysa default kalır
      if (def.type === 'bool') {
        let yes = 0, no = 0;
        for (const v of m.values()) v ? yes++ : no++;
        result[def.id] = yes > no; // beraberlik → false
      } else {
        // en çok oyu alan seçenek; beraberlikte default
        const counts = {};
        for (const ch of def.choices) counts[ch.value] = 0;
        for (const v of m.values()) if (v in counts) counts[v]++;
        let best = def.default, bestN = -1, tie = false;
        for (const ch of def.choices) {
          const n = counts[ch.value];
          if (n > bestN) { best = ch.value; bestN = n; tie = false; }
          else if (n === bestN) tie = true;
        }
        result[def.id] = tie ? def.default : best;
      }
    }
    return result;
  }
}

let nextCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // karışabilecekler (I,O,0,1) hariç
  let s = '';
  for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
};

/** Bir oyun odasının tüm durumu + faz makinesi. */
export class Room {
  /**
   * @param {string} code
   * @param {string} ownerId
   */
  constructor(code, ownerId) {
    this.code = code;
    this.ownerId = ownerId;
    this.phase = PHASE.LOBBY;
    this.mode = MODE.CLASSIC;
    /** @type {Map<string, {id:string,name:string,socketId:string|null,connected:boolean,avatar:string}>} */
    this.players = new Map();
    /** @type {string[]} oturma sırası */
    this.order = [];
    /** @type {Map<string, number>} P4: eşli mod — playerId → takım (0|1). Boşken takım yok. */
    this.teams = new Map();
    /** @type {Voting|null} */
    this.voting = null;
    /** @type {Record<string, boolean|number>} */
    this.enabledRules = defaultRules();
    /** Moda özel ayar (Blitz süresi / Skor hedefi). setMode'da varsayılan dolar. */
    this.modeConfig = {};
    /** @type {Map<string, number>} Skor modu: oyuncu → kümülatif puan (eller arası kalıcı). */
    this.scores = new Map();
    /** Kaçıncı el oynanıyor (skor modunda anlamlı). */
    this.roundNumber = 0;
    /** @type {Game|null} */
    this.game = null;
    this.createdAt = Date.now();
    this.lastActivity = Date.now();
    /** @type {number|null} TTL timer id */
    this.emptyTimer = null;
  }

  touch() { this.lastActivity = Date.now(); }

  addPlayer(id, name, socketId, avatar) {
    if (this.players.size >= MAX_PLAYERS) return { error: 'Oda dolu.' };
    if (this.phase !== PHASE.LOBBY) return { error: 'Oyun zaten başladı.' };
    this.players.set(id, { id, name, socketId, connected: true, avatar: sanitizeAvatar(avatar) });
    this.order.push(id);
    // Eşli modda yeni oyuncuya geçici dengeli takım ata (start anında kesinleşir).
    if (this.mode === MODE.TEAM) {
      let t0 = 0;
      for (const tid of this.teams.values()) if (tid === 0) t0++;
      this.teams.set(id, t0 <= (this.teams.size - t0) ? 0 : 1);
    }
    this.touch();
    return { ok: true };
  }

  removePlayer(id) {
    this.players.delete(id);
    this.order = this.order.filter((x) => x !== id);
    this.teams.delete(id); // P4
    if (this.ownerId === id) {
      const next = this.order.find((pid) => this.players.get(pid)?.connected);
      this.ownerId = next ?? this.order[0] ?? null;
    }
    this.touch();
  }

  setMode(mode) {
    if (this.phase !== PHASE.LOBBY) return { error: 'Lobi aşamasında değil.' };
    if (!Object.values(MODE).includes(mode)) return { error: 'Geçersiz mod.' };
    this.mode = mode;
    // Mod değişince moda özel varsayılan ayarları yükle (owner sonra değiştirebilir).
    this.modeConfig = { ...(MODE_CONFIG_DEFAULTS[mode] || {}) };
    // Eşli moda geçince katılım sırasına göre geçici dengeli atama yap;
    // moddan çıkınca takım eşlemesini temizle (UI/oturma düzeni karışmasın).
    if (mode === MODE.TEAM) this.assignTeams();
    else this.teams.clear();
    this.touch();
    return { ok: true };
  }

  /**
   * P4: lobide oyuncu takımını (0|1) seçer. Owner herkesi, oyuncu kendini değiştirebilir.
   * @param {string} actorId çağıran oyuncu
   * @param {string} targetId takımı değişecek oyuncu
   * @param {number} teamId 0 | 1
   */
  setTeam(actorId, targetId, teamId) {
    if (this.phase !== PHASE.LOBBY) return { error: 'Lobi aşamasında değil.' };
    if (this.mode !== MODE.TEAM) return { error: 'Eşli modda değil.' };
    if (actorId !== this.ownerId && actorId !== targetId) return { error: 'Yetkiniz yok.' };
    if (!this.players.has(targetId)) return { error: 'Oyuncu yok.' };
    if (teamId !== 0 && teamId !== 1) return { error: 'Geçersiz takım.' };
    this.teams.set(targetId, teamId);
    this.touch();
    return { ok: true };
  }

  /** P4: order'u sırayla 0,1,0,1... iki takıma böler (dengeli). */
  assignTeams() {
    this.teams = new Map(this.order.map((id, i) => [id, i % 2]));
  }

  /**
   * P4: takımlara göre çapraz (A-B-A-B) oturma sırası üretir; sıra hep rakibe geçer.
   * Takım üyelerini ayrı kuyruklara alıp dönüşümlü çıkarır. Dengesizlikte kalanlar sona eklenir.
   * @returns {string[]}
   */
  buildSeatingOrder() {
    const t0 = this.order.filter((id) => (this.teams.get(id) ?? 0) === 0);
    const t1 = this.order.filter((id) => (this.teams.get(id) ?? 0) === 1);
    const out = [];
    const n = Math.max(t0.length, t1.length);
    for (let i = 0; i < n; i++) {
      if (i < t0.length) out.push(t0[i]);
      if (i < t1.length) out.push(t1[i]);
    }
    return out;
  }

  /** Owner moda özel ayarı değiştirir (Blitz süresi / Skor hedefi). Sadece lobide. */
  setConfig(patch) {
    if (this.phase !== PHASE.LOBBY) return { error: 'Lobi aşamasında değil.' };
    const cfg = this.modeConfig;
    if (patch && typeof patch === 'object') {
      if ('turnTimerMs' in patch) {
        cfg.turnTimerMs = clamp(Number(patch.turnTimerMs) || 10000, MIN_TURN_TIMER_MS, MAX_TURN_TIMER_MS);
      }
      if ('winBy' in patch && (patch.winBy === 'target' || patch.winBy === 'rounds')) {
        cfg.winBy = patch.winBy;
      }
      if ('targetScore' in patch) {
        cfg.targetScore = clamp(Math.round(Number(patch.targetScore) || 200), 100, 1000);
      }
      if ('totalRounds' in patch) {
        cfg.totalRounds = clamp(Math.round(Number(patch.totalRounds) || 5), 2, 15);
      }
      if ('teamSize' in patch) {
        const ts = Math.round(Number(patch.teamSize) || 2);
        cfg.teamSize = ts === 3 ? 3 : 2;
      }
    }
    this.touch();
    return { ok: true };
  }

  /** Sahip oyunu başlatır. custom → VOTING; diğer modlar → preset kuralla PLAYING. */
  start() {
    if (this.phase !== PHASE.LOBBY) return { error: 'Zaten başladı.' };
    if (this.order.length < MIN_PLAYERS) return { error: 'En az 2 oyuncu gerekli.' };

    // P4: eşli mod — 2v2 (4) veya 3v3 (6); takımlar dengeli olmalı; çapraz diz.
    if (this.mode === MODE.TEAM) {
      const teamSize = this.modeConfig.teamSize === 3 ? 3 : 2;
      const required = teamSize * 2;
      if (this.order.length !== required) {
        return { error: `Eşli mod için tam ${required} oyuncu gerekli (${teamSize}v${teamSize}).` };
      }
      for (const id of this.order) if (!this.teams.has(id)) this.teams.set(id, 0);
      let t0 = 0;
      for (const id of this.order) if (this.teams.get(id) === 0) t0++;
      if (t0 !== teamSize) this.assignTeams();
      this.order = this.buildSeatingOrder();
    }

    if (this.mode === MODE.CUSTOM) {
      this.phase = PHASE.VOTING;
      this.voting = new Voting();
      this.touch();
      return { ok: true, voting: true };
    }
    this.enabledRules = rulesForMode(this.mode);
    // Skor modu: yeni turnuva, skorları sıfırla.
    this.scores = new Map(this.order.map((id) => [id, 0]));
    this.roundNumber = 0;
    this._startGame();
    return { ok: true };
  }

  castVote(playerId, ruleId, value) {
    if (this.phase !== PHASE.VOTING) return { error: 'Oylama aşamasında değil.' };
    this.voting.cast(playerId, ruleId, value);
    this.touch();
    if (this.voting.allVoted(this.order)) {
      this.enabledRules = this.voting.resolve();
      this._startGame();
      return { ok: true, done: true, enabledRules: this.enabledRules };
    }
    return { ok: true, done: false };
  }

  _startGame() {
    this.game = new Game(this.order, this.enabledRules);
    this.roundNumber++;
    this.phase = PHASE.PLAYING;
    this.touch();
  }

  finish() {
    this.phase = PHASE.FINISHED;
    this.touch();
  }

  /**
   * Skor modu: el bitince kazananın puanını ekler ve turnuva koşulunu kontrol eder.
   * Turnuva sürüyorsa BETWEEN_ROUNDS'a geçer (game özet için tutulur), bittiyse FINISHED.
   * @returns {{ done:boolean, roundPoints:number, winnerId:string|null }}
   */
  finishRound() {
    const winnerId = this.game?.winnerId ?? null;
    const roundPoints = this.game ? this.game.roundPointsForWinner() : 0;
    if (winnerId != null) {
      this.scores.set(winnerId, (this.scores.get(winnerId) || 0) + roundPoints);
    }
    const cfg = this.modeConfig;
    let done;
    if (cfg.winBy === 'rounds') {
      done = this.roundNumber >= (cfg.totalRounds || 5);
    } else {
      const top = Math.max(0, ...this.scores.values());
      done = top >= (cfg.targetScore || 200);
    }
    this.phase = done ? PHASE.FINISHED : PHASE.BETWEEN_ROUNDS;
    this.touch();
    return { done, roundPoints, winnerId };
  }

  /** Skor modu: BETWEEN_ROUNDS → yeni el. Skorlar/roundNumber Room'da kalıcı. */
  nextRound() {
    if (this.phase !== PHASE.BETWEEN_ROUNDS) return { error: 'El arası değil.' };
    this._startGame();
    return { ok: true };
  }

  /** FINISHED → LOBBY (yeni el için). */
  restart() {
    if (this.phase !== PHASE.FINISHED) return { error: 'Oyun bitmedi.' };
    this.game = null;
    this.voting = null;
    this.scores = new Map();
    this.roundNumber = 0;
    this.phase = PHASE.LOBBY;
    this.touch();
    return { ok: true };
  }
}

export { nextCode };
