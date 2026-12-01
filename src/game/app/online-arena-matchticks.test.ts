import { describe, expect, it } from 'vitest';
import { parseMatchTicks } from './online-arena-matchticks';

describe('parseMatchTicks', () => {
  it('accepts plain positive decimals', () => {
    expect(parseMatchTicks('1')).toBe(1);
    expect(parseMatchTicks('300')).toBe(300);
    expect(parseMatchTicks('007')).toBe(7);
    expect(parseMatchTicks('999999999')).toBe(999999999);
  });
  it('rejects lenient number syntax', () => {
    for (const raw of ['1e3', '0x10', '+5', '-5', '5.0', ' 5', '5 ', '', '0', '000', 'abc', '1234567890']) {
      expect(parseMatchTicks(raw), raw).toBeUndefined();
    }
  });
  it('returns the default when absent', () => {
    expect(parseMatchTicks(null)).toBeUndefined();
  });
});
