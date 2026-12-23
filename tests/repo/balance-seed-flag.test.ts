import { describe, expect, it } from 'vitest';
import { ARCADE_HARD_PARAMS, FULL_PARAMS, main, parseSeedBase, withSeedBase } from '../../tools/sim/balance';

describe('balance --seed', () => {
  it('keeps the recorded seed base by default (the very same params object)', () => {
    expect(parseSeedBase(undefined)).toBeUndefined();
    expect(withSeedBase(FULL_PARAMS, undefined)).toBe(FULL_PARAMS);
    expect(withSeedBase(ARCADE_HARD_PARAMS, undefined)).toBe(ARCADE_HARD_PARAMS);
    expect(JSON.stringify(withSeedBase(FULL_PARAMS, undefined))).toBe(JSON.stringify(FULL_PARAMS));
  });
  it('changes the seed base and nothing else', () => {
    const p = withSeedBase(ARCADE_HARD_PARAMS, parseSeedBase('1001'));
    expect(p.seed).toBe(1001);
    expect({ ...p, seed: ARCADE_HARD_PARAMS.seed }).toEqual(ARCADE_HARD_PARAMS);
  });
  it.each(['', '-1', '1.5', 'abc', '0x4', '1234567890'])('rejects %j', (raw) => {
    expect(() => parseSeedBase(raw)).toThrow(/--seed/);
  });
  it('refuses to record with another seed base and rejects bad values', () => {
    expect(main(['--seed', '7', '--record', '--out', '.scratch/never-written.json'])).toBe(2);
    expect(main(['--seed', 'x'])).toBe(2);
  });
});
