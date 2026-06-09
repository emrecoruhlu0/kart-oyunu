import { describe, it, expect, beforeEach } from 'vitest';
import { Game } from '../server/src/game/Game.js';
import { CARD_TYPE } from '../shared/events.js';
import { defaultRules } from '../shared/rules.js';

const P0 = 'p0';
const P1 = 'p1';
const P2 = 'p2';

function card(id, color, type, value) {
  return { id, color, type, value };
}

/** Kontrollü el/sıra ile oyun kurar (rastgele dağıtımı ezerek). */
function setupGame(order, rulesPatch = {}, init) {
  const rules = { ...defaultRules(), ...rulesPatch };
  const g = new Game(order, rules);
  if (init) init(g);
  return g;
}

describe('Game.catchUno', () => {
  it('UNO demeyen 1 kartlı rakibi yakalayınca +2 ceza verir', () => {
    const g = setupGame([P0, P1], { unoPenalty: true }, (game) => {
      game.hands.set(P0, [card('h0', 'red', CARD_TYPE.NUMBER, 1)]);
      game.hands.set(P1, [card('h1', 'blue', CARD_TYPE.NUMBER, 2)]);
      game.discardPile = [card('top', 'red', CARD_TYPE.NUMBER, 3)];
      game.activeColor = 'red';
      game.drawPile = [card('d1', 'green', CARD_TYPE.NUMBER, 4), card('d2', 'green', CARD_TYPE.NUMBER, 5)];
      game.turnIndex = 0;
    });

    const res = g.catchUno(P0, P1);
    expect(res.error).toBeUndefined();
    expect(g.handCount(P1)).toBe(3);
    expect(res.events[0].type).toBe('unoCaught');
    expect(res.events[0].count).toBe(2);
  });

  it('UNO demiş oyuncu yakalanamaz', () => {
    const g = setupGame([P0, P1], { unoPenalty: true }, (game) => {
      game.hands.set(P0, [card('h0', 'red', CARD_TYPE.NUMBER, 1)]);
      game.hands.set(P1, [card('h1', 'blue', CARD_TYPE.NUMBER, 2)]);
      game.discardPile = [card('top', 'red', CARD_TYPE.NUMBER, 3)];
      game.activeColor = 'red';
      game.saidUno.add(P1);
    });

    expect(g.catchUno(P0, P1).error).toMatch(/UNO demiş/);
  });
});

describe('Game.playCard — çift oyna', () => {
  it('çift oyna kartından sonra sıra aynı oyuncuda kalır', () => {
    const g = setupGame([P0, P1], { doubleCard: true }, (game) => {
      game.hands.set(P0, [
        card('dbl', 'wild', CARD_TYPE.DOUBLE),
        card('play', 'red', CARD_TYPE.NUMBER, 3),
        card('keep', 'blue', CARD_TYPE.NUMBER, 1),
      ]);
      game.hands.set(P1, [card('h1', 'blue', CARD_TYPE.NUMBER, 1)]);
      game.discardPile = [card('top', 'red', CARD_TYPE.NUMBER, 3)];
      game.activeColor = 'red';
      game.turnIndex = 0;
    });

    const res = g.playCard(P0, 'dbl');
    expect(res.error).toBeUndefined();
    expect(g.currentPlayerId).toBe(P0);
  });
});

describe('Game.playCard — kalkan', () => {
  it('birikmiş ceza varken kalkan oynanabilir', () => {
    const g = setupGame([P0, P1], { shieldCard: true, stacking: true }, (game) => {
      game.hands.set(P0, [
        card('sh', 'wild', CARD_TYPE.SHIELD),
        card('extra', 'red', CARD_TYPE.NUMBER, 2),
      ]);
      game.hands.set(P1, [card('h1', 'blue', CARD_TYPE.NUMBER, 1)]);
      game.discardPile = [card('top', 'red', CARD_TYPE.DRAW2)];
      game.activeColor = 'red';
      game.pendingDraw = 4;
      game.turnIndex = 0;
    });

    const res = g.playCard(P0, 'sh');
    expect(res.error).toBeUndefined();
    expect(g.shielded.has(P0)).toBe(true);
  });
});

describe('Game.callUno', () => {
  it('2 kart varken UNO denince işaretlenir', () => {
    const g = setupGame([P0, P1], {}, (game) => {
      game.hands.set(P0, [card('a', 'red', CARD_TYPE.NUMBER, 1), card('b', 'blue', CARD_TYPE.NUMBER, 2)]);
    });
    const res = g.callUno(P0);
    expect(res.events[0].type).toBe('unoCalled');
    expect(g.saidUno.has(P0)).toBe(true);
  });
});
