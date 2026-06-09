import { describe, it, expect } from 'vitest';
import { isPlayable, hasPlayable } from '../shared/playable.js';
import { CARD_TYPE } from '../shared/events.js';
import { defaultRules } from '../shared/rules.js';

const top = { id: 'top', color: 'red', type: CARD_TYPE.NUMBER, value: 5 };
const rules = () => ({ ...defaultRules(), stacking: true });

describe('isPlayable', () => {
  it('renk eşleşmesiyle oynanabilir', () => {
    const card = { id: 'c1', color: 'red', type: CARD_TYPE.NUMBER, value: 3 };
    expect(isPlayable(card, top, 'red', 0, rules())).toBe(true);
  });

  it('sayı eşleşmesiyle oynanabilir', () => {
    const card = { id: 'c2', color: 'blue', type: CARD_TYPE.NUMBER, value: 5 };
    expect(isPlayable(card, top, 'blue', 0, rules())).toBe(true);
  });

  it('ceza varken stacking kapalıysa oynanamaz', () => {
    const card = { id: 'c3', color: 'red', type: CARD_TYPE.DRAW2 };
    const r = { ...rules(), stacking: false };
    expect(isPlayable(card, top, 'red', 4, r)).toBe(false);
  });

  it('ceza varken kalkan her zaman oynanabilir', () => {
    const card = { id: 'c4', color: 'wild', type: CARD_TYPE.SHIELD };
    const r = { ...rules(), stacking: false };
    expect(isPlayable(card, top, 'red', 6, r)).toBe(true);
  });

  it('ceza varken stacking açıksa +2/+4 konabilir', () => {
    const d2 = { id: 'd2', color: 'green', type: CARD_TYPE.DRAW2 };
    const w4 = { id: 'w4', color: 'wild', type: CARD_TYPE.WILD4 };
    const r = rules();
    expect(isPlayable(d2, top, 'red', 2, r)).toBe(true);
    expect(isPlayable(w4, top, 'red', 2, r)).toBe(true);
  });

  it('bomba ceza varken oynanamaz (kalkan dışında kaçış yok)', () => {
    const bomb = { id: 'b1', color: 'wild', type: CARD_TYPE.BOMB };
    expect(isPlayable(bomb, top, 'red', 4, rules())).toBe(false);
  });

  it('bomba ceza yokken oynanabilir', () => {
    const bomb = { id: 'b2', color: 'wild', type: CARD_TYPE.BOMB };
    expect(isPlayable(bomb, top, 'red', 0, rules())).toBe(true);
  });
});

describe('hasPlayable', () => {
  it('elde oynanabilir kart varsa true döner', () => {
    const hand = [
      { id: 'x', color: 'green', type: CARD_TYPE.NUMBER, value: 9 },
      { id: 'y', color: 'red', type: CARD_TYPE.NUMBER, value: 5 },
    ];
    expect(hasPlayable(hand, top, 'green', 0, rules())).toBe(true);
  });
});
