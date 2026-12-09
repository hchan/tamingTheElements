import { describe, expect, it } from 'vitest';
import { cap, mmss, percentWords, plural } from './text';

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

describe('mmss', () => {
  it.each([
    [-5, '0:00'],
    [0, '0:00'],
    [7.9, '0:07'],
    [59, '0:59'],
    [60, '1:00'],
    [65, '1:05'],
    [720, '12:00'],
    [NaN, '0:00'],
    [Infinity, '0:00'],
  ])('mmss(%f) = %j', (secs, out) => {
    expect(mmss(secs)).toBe(out);
  });
});

describe('percentWords', () => {
  it.each([
    [40, '40 percent'],
    [12.6, '13 percent'],
    [0, '0 percent'],
    [NaN, '0 percent'],
  ])('percentWords(%d) = %j', (n, out) => {
    expect(percentWords(n)).toBe(out);
  });
});
