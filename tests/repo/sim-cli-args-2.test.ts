import { describe, expect, it } from 'vitest';
import { parseIntFlag as pacing } from '../../tools/sim/round-pacing';
import { parseIntFlag as range } from '../../tools/sim/range-probe';
import { parseIntFlag as stun } from '../../tools/sim/stun-lock';

describe.each([['round-pacing', pacing], ['range-probe', range], ['stun-lock', stun]] as const)('%s parseIntFlag', (_n, parse) => {
  it('accepts digits in range and the default', () => {
    expect(parse('seeds', '7', 1, 1, 100)).toBe(7);
    expect(parse('seeds', undefined, 4, 1, 100)).toBe(4);
    expect(parse('seeds', '100', 1, 1, 100)).toBe(100);
  });
  it.each(['abc', '1e2', '0x2', ' 5', '2.5', '', '-1', '+3', '0', '101'])('rejects %j naming the flag', (bad) => {
    expect(() => parse('seeds', bad, 4, 1, 100)).toThrow(/--seeds: expected an integer/);
  });
});
