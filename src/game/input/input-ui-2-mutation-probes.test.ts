import { Cmd } from '@core/index';
import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, type Bindings } from '../platform/input/bindings';
import { ASSIST_KEY, assistFromHeld, commandFromHeld, rebind, snagCommand } from './key-map';
import { P2_BINDINGS, controlsHint, playerOneForLocalTwo } from './local-two';

// Gaps found by hand mutation (mutation-probe-game-input-ui-2-1216): each case was red with the named mutation.
describe('local-two', () => {
  const clash: Bindings = { ...DEFAULT_BINDINGS, slot1: ['KeyU'], slot5: [] };
  it('an action Player 1 left unbound stays unbound when a clash forces a rewrite (no default fallback)', () => {
    expect(playerOneForLocalTwo(clash).slot5).toEqual([]);
  });
  it('the compact hint lists only the core keys, the full hint lists more', () => {
    const full = controlsHint('Player 2', P2_BINDINGS);
    const compact = controlsHint('Player 2', P2_BINDINGS, true);
    expect(full).toContain('weather');
    expect(compact).not.toContain('weather');
    expect(compact).toContain('attack 2');
  });
  it('the hint omits an action with no key', () => {
    expect(controlsHint('P', { ...P2_BINDINGS, dash: [] })).not.toContain('dash');
  });
});

describe('key-map', () => {
  it('bench heal (Element + Down) is dropped outside Arcade and sent inside it', () => {
    const b = rebind(DEFAULT_BINDINGS, 'benchHeal', ['KeyH']);
    expect(commandFromHeld(b, new Set(['KeyH']), false, false)).toBe(0);
    expect(commandFromHeld(b, new Set(['KeyH']), false, true)).toBe(Cmd.elemental | Cmd.down);
  });
  it('the Assist key works only while unbound and the match has Assist on', () => {
    const held = new Set([ASSIST_KEY]);
    expect(assistFromHeld(DEFAULT_BINDINGS, held, true)).toBe(Cmd.assist);
    expect(assistFromHeld(rebind(DEFAULT_BINDINGS, 'slot1', [ASSIST_KEY]), held, true)).toBe(0);
    expect(assistFromHeld(DEFAULT_BINDINGS, held, false)).toBe(0);
  });
  it('snagCommand maps slot 1 to secondary, 0 to primary, anything else to nothing', () => {
    expect(snagCommand(0)).toBe(Cmd.primary);
    expect(snagCommand(1)).toBe(Cmd.secondary);
    expect(snagCommand(-1)).toBe(0);
    expect(snagCommand(undefined)).toBe(0);
  });
});
