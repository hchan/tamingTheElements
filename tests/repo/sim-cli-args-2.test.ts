import { describe, expect, it } from 'vitest';
import { parseIntFlag } from '../../tools/sim/cli-flags';

// tools/sim/ tests are not collected by vitest (include is tests/{repo,lint,sim}), so the shared flag test lives here.
describe('tools/sim/cli-flags parseIntFlag', () => {
  it('accepts digits in range and the default', () => {
    expect(parseIntFlag('seeds', '7', 1, 1, 100)).toBe(7);
    expect(parseIntFlag('seeds', undefined, 4, 1, 100)).toBe(4);
    expect(parseIntFlag('seeds', '100', 1, 1, 100)).toBe(100);
    expect(parseIntFlag('seeds', '1', 4, 1, 100)).toBe(1);
  });
  it.each(['abc', '1e2', '0x2', ' 5', '2.5', '', '-1', '+3', '0', '101'])('rejects %j naming the flag', (bad) => {
    expect(() => parseIntFlag('seeds', bad, 4, 1, 100)).toThrow(/--seeds: expected an integer/);
  });
  it('does not range-check the default', () => {
    expect(parseIntFlag('seeds', undefined, 500, 1, 100)).toBe(500);
  });
});
