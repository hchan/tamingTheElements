import { describe, expect, it } from 'vitest';
import { cap, plural } from './text';

describe('cap', () => {
  it.each([
    ['', ''],
    ['a', 'A'],
    ['fire', 'Fire'],
    ['Fire', 'Fire'],
  ])('cap(%j) = %j', (input, out) => {
    expect(cap(input)).toBe(out);
  });
});

describe('plural', () => {
  it.each([
    [0, 'snag', '0 snags'],
    [1, 'snag', '1 snag'],
    [2, 'trap', '2 traps'],
  ])('plural(%i, %j) = %j', (n, word, out) => {
    expect(plural(n, word)).toBe(out);
  });
});
