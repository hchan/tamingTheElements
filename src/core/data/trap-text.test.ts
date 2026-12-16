import { describe, expect, it } from 'vitest';
import { TrapKind } from './arcade-traps';
import { TRAP_DESCRIPTIONS, TRAP_NAMES, TRAP_WORD } from './text-ids';

describe('trap display text tables', () => {
  it('has one name and one description per TrapKind value', () => {
    const kinds = Object.values(TrapKind);
    expect(TRAP_NAMES).toHaveLength(kinds.length);
    expect(TRAP_DESCRIPTIONS).toHaveLength(kinds.length);
  });

  it('keeps index 0 (none) empty in both tables', () => {
    expect(TRAP_NAMES[TrapKind.none]).toBe('');
    expect(TRAP_DESCRIPTIONS[TrapKind.none]).toBe('');
  });

  it('indexes names by TrapKind', () => {
    expect(TRAP_NAMES[TrapKind.fireBomb]).toBe('Fire Bomb');
    expect(TRAP_NAMES[TrapKind.puddle]).toBe('Puddle');
    expect(TRAP_NAMES[TrapKind.spike]).toBe('Spike');
    expect(TRAP_NAMES[TrapKind.gust]).toBe('Gust');
  });

  it('gives every real trap a unique, non-empty name and description', () => {
    const real = [TrapKind.fireBomb, TrapKind.puddle, TrapKind.spike, TrapKind.gust];
    expect(new Set(real.map((k) => TRAP_NAMES[k])).size).toBe(real.length);
    expect(new Set(real.map((k) => TRAP_DESCRIPTIONS[k])).size).toBe(real.length);
    for (const k of real) {
      expect(TRAP_NAMES[k]).toMatch(/^[A-Z][A-Za-z ]+$/);
      expect(TRAP_DESCRIPTIONS[k]).toMatch(/^[A-Z][^.]+\.( [A-Z][^.]+\.)*$/);
    }
  });

  it('uses the button word Trap and never the banned player-facing words', () => {
    expect(TRAP_WORD).toBe('Trap');
    for (const s of [...TRAP_NAMES, ...TRAP_DESCRIPTIONS]) expect(s).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
});
