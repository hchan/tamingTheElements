import { describe, expect, it } from 'vitest';
import { DEFAULT_MIN, parseMin } from '../../tools/assets/hero-floor-args';

describe('hero-floor-args audit (1218bg)', () => {
  it('defaults to 1.5 when the flag is absent', () => {
    expect(DEFAULT_MIN).toBe('1.5');
    expect(parseMin(undefined)).toBe(1.5);
  });
  it('accepts plain integers and decimals, including 0', () => {
    expect(parseMin('0')).toBe(0);
    expect(parseMin('3')).toBe(3);
    expect(parseMin('12.25')).toBe(12.25);
  });
  it('rejects anything that is not a plain unsigned decimal, naming the value', () => {
    for (const bad of ['', '-1', '+1', '1e3', '0x10', 'Infinity', 'NaN', '1.', '.5', '1.5x', '1.5.5',' 1', '1\n']) {
      expect(() => parseMin(bad), bad).toThrow(`usage: --min must be a plain decimal number >= 0 (got "${bad}")`);
    }
  });
  it('rejects a digit string too large to be finite', () => {
    expect(() => parseMin('9'.repeat(400))).toThrow('usage: --min must be a finite number');
  });
});
