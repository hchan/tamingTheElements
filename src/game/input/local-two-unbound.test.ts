import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, GAME_ACTIONS, bindSteal, bindingsToSave, parseBindings, tryBind, type Bindings, type GameAction } from '../platform/input/bindings';
import { P2_BINDINGS, boundCodes, playerOneForLocalTwo } from './local-two';

/** What the Key Bindings screen does for a press: bind it, or "Move it here" when another action holds it. */
const press = (b: Bindings, action: GameAction, slot: number, code: string): Bindings => {
  const r = tryBind(b, action, slot, code);
  if (r.ok) return r.bindings;
  if (r.reason === 'reserved') throw new Error(`${code} is reserved`);
  return bindSteal(b, action, slot, code);
};

describe('two players on one keyboard: no Player 1 action is left without a key', () => {
  it('Dash on a Player 2 key while Primary Ability holds both Dash defaults', () => {
    let b = press(DEFAULT_BINDINGS, 'slot1', 0, 'KeyE');
    b = press(b, 'slot1', 1, 'Digit7');
    b = press(b, 'dash', 0, 'KeyY');
    expect(parseBindings(bindingsToSave(b))).toEqual(b);
    const p1 = playerOneForLocalTwo(b);
    expect(p1.slot1).toEqual(['KeyE', 'Digit7']);
    expect(p1.dash).toHaveLength(1);
    const codes = boundCodes(p1);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.filter((c) => boundCodes(P2_BINDINGS).includes(c))).toEqual([]);
  });

  it('even when Player 1 holds every default key and the rest are Player 2 keys', () => {
    const defaults = GAME_ACTIONS.flatMap((a) => [...DEFAULT_BINDINGS[a]]);
    const theirs = boundCodes(P2_BINDINGS);
    const b = {} as Record<GameAction, readonly string[]>;
    // The first actions keep all the default keys (two each); every action after them is on a Player 2 key only.
    GAME_ACTIONS.forEach((a, i) => {
      const own = defaults.slice(i * 2, i * 2 + 2);
      b[a] = own.length > 0 ? own : [theirs[i - Math.ceil(defaults.length / 2)] as string];
    });
    const p1 = playerOneForLocalTwo(b);
    for (const a of GAME_ACTIONS) expect(p1[a].length, a).toBeGreaterThan(0);
    const codes = boundCodes(p1);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.filter((c) => theirs.includes(c))).toEqual([]);
  });

  it('an action the player left without a key stays that way', () => {
    const b = press(press(DEFAULT_BINDINGS, 'slot1', 0, 'KeyY'), 'slot2', 0, 'Digit9');
    expect(b.slot3).toEqual([]);
    expect(playerOneForLocalTwo(b).slot3).toEqual([]);
  });
});
