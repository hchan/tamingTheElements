import { describe, expect, it } from 'vitest';
import { precheckReason } from '../../tools/ci/nightly-precheck';

const SHA = 'ef428530123456789';

describe('precheckReason', () => {
  it('falls back to the fixed string with no names', () => {
    expect(precheckReason(SHA, [])).toBe('precheck failed at ef42853; not submitted');
  });
  it('names one file', () => {
    expect(precheckReason(SHA, ['a.test.ts'])).toBe('precheck failed at ef42853: a.test.ts (1); not submitted');
  });
  it('names three files', () => {
    expect(precheckReason(SHA, ['a', 'b', 'c'])).toBe('precheck failed at ef42853: a, b, c (3); not submitted');
  });
  it('caps at three names and counts all five', () => {
    const r = precheckReason(SHA, ['a', 'b', 'c', 'd', 'e']);
    expect(r).toBe('precheck failed at ef42853: a, b, c (5); not submitted');
    expect(r.startsWith('precheck failed')).toBe(true);
  });
});
