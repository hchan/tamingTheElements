import { describe, expect, it } from 'vitest';
import { ARCADE_HARD_PARAMS, FULL_PARAMS, main, parseSeeds, withSeeds } from '../../tools/sim/balance';

describe('balance --seeds', () => {
  it('keeps the recorded seed count by default (the very same params object)', () => {
    expect(parseSeeds(undefined)).toBeUndefined();
    expect(withSeeds(FULL_PARAMS, undefined)).toBe(FULL_PARAMS);
    expect(JSON.stringify(withSeeds(ARCADE_HARD_PARAMS, undefined))).toBe(JSON.stringify(ARCADE_HARD_PARAMS));
  });
  it('changes the seed count and nothing else', () => {
    const p = withSeeds(ARCADE_HARD_PARAMS, parseSeeds('4'));
    expect(p.seeds).toBe(4);
    expect({ ...p, seeds: ARCADE_HARD_PARAMS.seeds }).toEqual(ARCADE_HARD_PARAMS);
  });
  it.each(['', '0', '-1', '1.5', 'abc', '0x4', '1e2'])('rejects %j', (raw) => {
    expect(() => parseSeeds(raw)).toThrow(/--seeds/);
  });
  it('usage errors: bad value, record, and --seeds-2v2 together', () => {
    expect(main(['--seeds', 'x'])).toBe(2);
    expect(main(['--seeds', '2', '--record', '--out', '.scratch/never-written.json'])).toBe(2);
    expect(main(['--seeds', '2', '--seeds-2v2', '2', '--ruleset', 'arcade', '--team-size', '2'])).toBe(2);
  });
});
