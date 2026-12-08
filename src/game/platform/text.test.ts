import { describe, expect, it } from 'vitest';
import { cap } from './text';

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
