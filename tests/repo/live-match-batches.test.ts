import { describe, expect, it } from 'vitest';
import { parseBatches } from '../../tools/live-match-args';

describe('live-match TTE_BATCHES parsing', () => {
  it('defaults to 20 when unset', () => { expect(parseBatches(undefined)).toBe(20); });
  it('accepts positive integers', () => { expect(parseBatches('5')).toBe(5); expect(parseBatches('020')).toBe(20); });
  it.each(['abc', '', '0', '-3', '1.5', ' 7', '7 ', '1e2', 'NaN', '99999999999999999999'])('rejects %j', (v) => {
    expect(parseBatches(v)).toBeUndefined();
  });
});
