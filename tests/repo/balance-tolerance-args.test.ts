import { describe, expect, it } from 'vitest';
import { DEFAULT_TOLERANCE, parseTolerance } from '../../tools/sim/balance';

describe('balance --tolerance parsing', () => {
  it.each(['', ' ', '0x1', '-1', 'abc', '1e3'])('rejects %j', (raw) => {
    expect(() => parseTolerance(raw)).toThrow(/--tolerance/);
  });
  it('uses the default when absent', () => {
    expect(parseTolerance(undefined)).toBe(DEFAULT_TOLERANCE);
  });
  it('accepts decimals', () => {
    expect(parseTolerance('0.5')).toBe(0.5);
    expect(parseTolerance('0')).toBe(0);
  });
});
