// Ayarlı modda oylanan opsiyonel kurallar — çekirdek 5.
// Hem client (oylama ekranı) hem server (kural motoru) bunu import eder.
//
// type 'bool'  → Evet/Hayır oyu; çoğunluk Evet ise açık (beraberlik = kapalı).
// type 'choice'→ seçeneklerden oy; en çok oyu alan seçenek (beraberlik = default).

import { MODE } from './events.js';

/**
 * @typedef {Object} RuleDef
 * @property {string} id
 * @property {string} label
 * @property {'bool'|'choice'} type
 * @property {boolean|number} default
 * @property {Array<{value:number,label:string}>} [choices]
 */

/** @type {RuleDef[]} */
export const RULE_DEFS = [
  {
    id: 'stacking',
    label: '+2 / +4 üst üste konabilsin mi?',
    type: 'bool',
    default: false,
  },
  {
    id: 'drawToMatch',
    label: 'Oynanabilir kart gelene kadar çek?',
    type: 'bool',
    default: false,
  },
  {
    id: 'forcePlay',
    label: 'Çektiğin kart oynanabiliyorsa oynamak zorunlu mu?',
    type: 'bool',
    default: false,
  },
  {
    id: 'unoPenalty',
    label: 'UNO demezsen +2 ceza?',
    type: 'bool',
    default: true,
  },
  {
    id: 'startingHand',
    label: 'Başlangıç el kart sayısı',
    type: 'choice',
    default: 7,
    choices: [
      { value: 5, label: '5 kart' },
      { value: 7, label: '7 kart' },
      { value: 10, label: '10 kart' },
    ],
  },
];

/** Klasik mod için varsayılan kural seti. */
export function defaultRules() {
  /** @type {Record<string, boolean|number>} */
  const r = {};
  for (const def of RULE_DEFS) r[def.id] = def.default;
  return r;
}

// Mod → kural preset'i. Her mod, mevcut 5 kuralın sabit bir kombinasyonudur;
// kural sözlüğü genişletilmez. Blitz/Skor kuralları normaldir, ek davranışları
// (süre / puan) MODE_CONFIG_DEFAULTS'ta orthogonal config olarak taşınır.
export const MODE_PRESETS = {
  [MODE.CLASSIC]: () => defaultRules(),
  [MODE.QUICK]: () => ({ ...defaultRules(), startingHand: 5, stacking: true, forcePlay: true }),
  [MODE.CHAOS]: () => ({ ...defaultRules(), stacking: true, drawToMatch: true, forcePlay: true }),
  [MODE.BLITZ]: () => defaultRules(),
  [MODE.SCORE]: () => defaultRules(),
};

/** Bir modun kural setini döndürür (bilinmeyen mod → klasik). */
export function rulesForMode(mode) {
  return (MODE_PRESETS[mode] || MODE_PRESETS[MODE.CLASSIC])();
}

// Moda özel, oylama dışı ayar varsayılanları (oda sahibi lobide değiştirir).
export const MODE_CONFIG_DEFAULTS = {
  [MODE.BLITZ]: { turnTimerMs: 10000 },
  [MODE.SCORE]: { winBy: 'target', targetScore: 200, totalRounds: 5 },
};
