import { describe, expect, it } from 'vitest';
import { SHA_RE } from '../../tools/ci/long-gate-status';

describe('long-gate-status SHA_RE', () => {
  it('accepts 40 lower-case hex characters', () => {
    expect(SHA_RE.test('a'.repeat(40))).toBe(true);
    expect(SHA_RE.test('0123456789abcdef'.repeat(2) + '01234567')).toBe(true);
  });
  it.each([
    ['39 characters', 'a'.repeat(39)],
    ['41 characters', 'a'.repeat(41)],
    ['upper-case hex', 'A'.repeat(40)],
    ['a trailing newline', 'a'.repeat(40) + '\n'],
    ['a g character', 'a'.repeat(39) + 'g'],
  ])('rejects %s', (_name, v) => {
    expect(SHA_RE.test(v)).toBe(false);
  });
});
