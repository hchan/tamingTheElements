import { describe, expect, it } from 'vitest';
import { compareNumbers, compareStrings } from './compare';

describe('compareStrings', () => {
  it('returns -1, 0, 1 by UTF-16 code unit order', () => {
    expect(compareStrings('a', 'b')).toBe(-1);
    expect(compareStrings('b', 'a')).toBe(1);
    expect(compareStrings('same', 'same')).toBe(0);
  });

  it('orders uppercase before lowercase and prefixes before extensions', () => {
    expect(compareStrings('Z', 'a')).toBe(-1);
    expect(compareStrings('ab', 'abc')).toBe(-1);
    expect(compareStrings('', 'a')).toBe(-1);
  });

  it('sorts a mixed list into code unit order', () => {
    const words = ['pear', 'Apple', 'apple', 'fig', ''];
    expect([...words].sort(compareStrings)).toEqual(['', 'Apple', 'apple', 'fig', 'pear']);
  });
});

describe('compareNumbers', () => {
  it('sorts ascending, unlike the default string sort', () => {
    expect([10, 9, 1, -5, 100].sort(compareNumbers)).toEqual([-5, 1, 9, 10, 100]);
  });

  it('is zero for equal values and signed otherwise', () => {
    expect(compareNumbers(3, 3)).toBe(0);
    expect(compareNumbers(1, 4)).toBeLessThan(0);
    expect(compareNumbers(4, 1)).toBeGreaterThan(0);
  });
});
