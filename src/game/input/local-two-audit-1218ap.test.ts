import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, type Bindings } from '../platform/input/bindings';
import { P2_BINDINGS, boundCodes, controlsHint, playerOneForLocalTwo } from './local-two';

describe('local two audit', () => {
  it('compact hint keeps only the core keys', () => {
    expect(controlsHint('Player 2', P2_BINDINGS, true)).toBe('Player 2: I J K L move, U attack, O attack 2, Y dash, N guard, B super, . tag, , tag 2');
  });
  it('the hint joins several keys of one action with a slash and uses the last key per direction', () => {
    expect(controlsHint('P1', DEFAULT_BINDINGS, true)).toBe('P1: W A S D move, 1/Space attack, 2/Enter attack 2, E/7 dash, Q/6 guard, X/5 super, 9 tag, 0 tag 2');
  });
  it('an action whose keys all clash falls back to defaults not taken, and an empty action stays empty', () => {
    const b: Bindings = { ...DEFAULT_BINDINGS, slot1: ['KeyU'], capture: [], dash: ['KeyY', 'KeyE'] };
    const out = playerOneForLocalTwo(b);
    expect(out.slot1).toEqual(['Digit1', 'Space']);
    expect(out.capture).toEqual([]);
    expect(out.dash).toEqual(['KeyE']);
    expect(out.up).toEqual(['ArrowUp', 'KeyW']);
  });
  it('a fallback drops a default already kept by another action', () => {
    const b: Bindings = { ...DEFAULT_BINDINGS, slot1: ['KeyU'], slot2: ['Space'] };
    expect(playerOneForLocalTwo(b).slot1).toEqual(['Digit1']);
  });
  it('boundCodes lists every key and P2 has 18 of them', () => {
    expect(boundCodes(P2_BINDINGS)).toHaveLength(18);
    expect(boundCodes({ ...DEFAULT_BINDINGS, up: [] })).not.toContain('KeyW');
  });
});
