import { describe, expect, it } from 'vitest';
import { compareNumbers, compareStrings } from './compare';

describe('compare exact (1218bo)', () => {
  it('compareStrings returns exactly -1, 1, 0', () => {
    expect(compareStrings('a', 'b')).toBe(-1);
    expect(compareStrings('b', 'a')).toBe(1);
    expect(compareStrings('a', 'a')).toBe(0);
    expect(compareStrings('', 'a')).toBe(-1);
    expect(compareStrings('ab', 'a')).toBe(1);
    expect(compareStrings('Z', 'a')).toBe(-1);
  });
  it('compareNumbers is a minus b', () => {
    expect(compareNumbers(3, 5)).toBe(-2);
    expect(compareNumbers(5, 3)).toBe(2);
    expect(compareNumbers(4, 4)).toBe(0);
    expect(compareNumbers(-1, 1)).toBe(-2);
    expect([10, 9, 100, 1].sort(compareNumbers)).toEqual([1, 9, 10, 100]);
  });
});
