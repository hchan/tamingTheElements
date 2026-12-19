import { describe, expect, it } from 'vitest';
import { parseSeeds } from '../../tools/sim/ability-usage';
import { parseIntFlag } from '../../tools/sim/cli-flags';
import {
  PARRY_MAX_TICKS,
  planOf,
} from '../../tools/sim/hard-target-avoidance';
import { ARCADE_AI_GUARD_AT } from '../../src/core/agents/scripted-ai/arcade-ai-knobs';
import { ARCADE_AI_REFLEX_TICKS } from '../../src/core/agents/scripted-ai/arcade-ai';

describe('parseIntFlag audit (1218o)', () => {
  it('returns the default only when raw is undefined, even if the default is out of range', () => {
    expect(parseIntFlag('n', undefined, 7, 1, 3)).toBe(7);
  });

  it('accepts both inclusive bounds and rejects one past each', () => {
    expect(parseIntFlag('n', '1', 5, 1, 9)).toBe(1);
    expect(parseIntFlag('n', '9', 5, 1, 9)).toBe(9);
    expect(parseIntFlag('n', '0', 5, 0, 9)).toBe(0);
    expect(() => parseIntFlag('n', '0', 5, 1, 9)).toThrow('--n: expected an integer in 1..9, got "0"');
    expect(() => parseIntFlag('n', '10', 5, 1, 9)).toThrow('--n: expected an integer in 1..9, got "10"');
  });

  it('rejects non-digit and unsafe forms with the flag name and raw text', () => {
    for (const raw of ['', '-1', '1.5', '1e2', ' 3', '3 ', '0x10', '+3', '99999999999999999999']) {
      expect(() => parseIntFlag('seeds', raw, 1, 0, Number.MAX_SAFE_INTEGER)).toThrow(`--seeds: expected an integer in 0..9007199254740991, got "${raw}"`);
    }
    expect(parseIntFlag('n', '007', 1, 0, 10)).toBe(7);
    expect(() => parseIntFlag('n', '9007199254740993', 1, 0, 1e20)).toThrow('got "9007199254740993"');
  });
});

describe('parseSeeds audit (1218o)', () => {
  it('defaults to 4 and returns the parsed positive integer', () => {
    expect(parseSeeds(undefined)).toBe(4);
    expect(parseSeeds('1')).toBe(1);
    expect(parseSeeds('250')).toBe(250);
  });

  it('rejects zero, signs, decimals, blanks and unsafe integers with the raw text', () => {
    for (const raw of ['0', '-3', '2.5', '', ' 2', '1e3', '9007199254740993']) {
      expect(() => parseSeeds(raw)).toThrow(`--seeds must be a positive integer, got "${raw}"`);
    }
  });
});

describe('planOf audit (1218o)', () => {
  it('splits plans at the inclusive tick boundaries', () => {
    expect([ARCADE_AI_REFLEX_TICKS, PARRY_MAX_TICKS, ARCADE_AI_GUARD_AT]).toEqual([3, 7, 20]);

    expect(planOf(ARCADE_AI_REFLEX_TICKS)).toBe('reflex');
    expect(planOf(ARCADE_AI_REFLEX_TICKS + 1)).toBe('parry');
    expect(planOf(PARRY_MAX_TICKS)).toBe('parry');
    expect(planOf(PARRY_MAX_TICKS + 1)).toBe('guard');
    expect(planOf(ARCADE_AI_GUARD_AT)).toBe('guard');
    expect(planOf(ARCADE_AI_GUARD_AT + 1)).toBe('early');
    expect(planOf(0)).toBe('reflex');
  });
});
