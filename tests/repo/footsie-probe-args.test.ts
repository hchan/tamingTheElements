import { describe, expect, it } from 'vitest';
import { parsePositiveInt } from '../../tools/sim/footsie-probe';

describe('footsie-probe strict numeric flags', () => {
  it('accepts a digit-only integer >= 1', () => {
    expect(parsePositiveInt('seeds', '3')).toBe(3);
    expect(parsePositiveInt('races', '12')).toBe(12);
  });
  it.each(['abc', '', '0', '-1', '1e2', '0x2', '1.5', ' 3'])('rejects %j naming the flag', (raw) => {
    expect(() => parsePositiveInt('seeds', raw)).toThrow(/--seeds/);
  });
});
