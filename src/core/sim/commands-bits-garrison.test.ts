import { describe, expect, it } from 'vitest';
import { ELEMENTAL_DAMAGE_MULT, ELEMENTAL_REDUCTION_MULT } from '../rules/damage';
import { GARRISON_COMPARATORS } from '../rules/garrison';
import type { GarrisonEntry } from '../rules/garrison';
import { Cmd, hasCmd } from './commands';

const e = (id: string, experience: number, characterName: string): GarrisonEntry => ({
  id,
  experience,
  characterName,
  createdTime: 0,
  lastModifiedTime: 0,
});

describe('hasCmd', () => {
  it('tests a single bit of the mask', () => {
    const c = Cmd.up | Cmd.primary;
    expect(hasCmd(c, Cmd.up)).toBe(true);
    expect(hasCmd(c, Cmd.primary)).toBe(true);
    expect(hasCmd(c, Cmd.down)).toBe(false);
  });
  it('is false for the empty mask and true if any bit of a multi-bit probe matches', () => {
    expect(hasCmd(0, Cmd.left)).toBe(false);
    expect(hasCmd(Cmd.left, Cmd.left | Cmd.right)).toBe(true);
  });
});

describe('elemental multipliers', () => {
  it('are the legacy 1.25 and positive', () => {
    expect(ELEMENTAL_DAMAGE_MULT).toBe(1.25);
    expect(ELEMENTAL_REDUCTION_MULT).toBe(1.25);
  });
});

describe('GARRISON_COMPARATORS', () => {
  it('order 1 puts higher experience first, order 2 sorts by name', () => {
    const lo = e('a', 1, 'Fiara');
    const hi = e('b', 9, 'Pax');
    expect(GARRISON_COMPARATORS[1](lo, hi)).toBeGreaterThan(0);
    expect(GARRISON_COMPARATORS[2](lo, hi)).toBeLessThan(0);
  });
  it('every order falls back to id on a full tie and is antisymmetric', () => {
    const a = e('a', 5, 'Echo');
    const b = e('b', 5, 'Echo');
    for (const k of [1, 2, 3] as const) {
      expect(GARRISON_COMPARATORS[k](a, b)).toBeLessThan(0);
      expect(GARRISON_COMPARATORS[k](b, a)).toBeGreaterThan(0);
      expect(GARRISON_COMPARATORS[k](a, a)).toBe(0);
    }
  });
});
