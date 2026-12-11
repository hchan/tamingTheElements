import { describe, expect, it } from 'vitest';
import { headMismatchTag } from '../../tools/ci/e2e-run-sha';

describe('headMismatchTag', () => {
  it('is empty when the tested sha is undefined or empty', () => {
    expect(headMismatchTag(undefined, 'abcdef0123')).toBe('');
    expect(headMismatchTag('', 'abcdef0123')).toBe('');
  });

  it('is empty when HEAD is undefined or empty', () => {
    expect(headMismatchTag('abcdef0123', undefined)).toBe('');
    expect(headMismatchTag('abcdef0123', '')).toBe('');
  });

  it('cuts both shas to 7 characters in the MISMATCH tag', () => {
    expect(headMismatchTag('1234567890abcdef', 'fedcba0987654321')).toBe(
      ' [MISMATCH: tested 1234567, HEAD is fedcba0; NOT proof for HEAD]',
    );
  });

  it('keeps shas shorter than 7 characters whole', () => {
    expect(headMismatchTag('abc', 'def')).toBe(' [MISMATCH: tested abc, HEAD is def; NOT proof for HEAD]');
  });

  it('does not compare the shas itself: equal shas still yield a tag (callers decide)', () => {
    expect(headMismatchTag('abcdef0123', 'abcdef0123')).toContain('MISMATCH: tested abcdef0, HEAD is abcdef0');
  });
});
