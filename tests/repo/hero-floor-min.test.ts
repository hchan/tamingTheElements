import { describe, expect, it } from 'vitest';
import { parseMin } from '../../tools/assets/hero-floor-args';

describe('hero-floor-contrast --min', () => {
  it('defaults when absent and accepts plain decimals', () => {
    expect(parseMin(undefined)).toBe(1.5);
    expect(parseMin('0')).toBe(0);
    expect(parseMin('2')).toBe(2);
    expect(parseMin('3.25')).toBe(3.25);
  });
  it.each(['abc', '', '0x10', '1e3', 'Infinity', '-1', '1.', '.5', ' 2', 'NaN'])('rejects %j', (bad) => {
    expect(() => parseMin(bad)).toThrow(/usage/);
  });
});
