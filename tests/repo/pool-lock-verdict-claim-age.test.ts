import { describe, expect, it } from 'vitest';
import { SHARED_FILES, claimAgeText } from '../../tools/ci/pool-lock-verdict';

describe('claimAgeText', () => {
  it('formats 0 ms as 0h00m', () => {
    expect(claimAgeText(0)).toBe('0h00m');
  });
  it('rounds 59 s down to 0h00m', () => {
    expect(claimAgeText(59_000)).toBe('0h00m');
  });
  it('pads 61 min to 1h01m', () => {
    expect(claimAgeText(61 * 60_000)).toBe('1h01m');
  });
  it('does not wrap hours past a day: 25 h is 25h00m', () => {
    expect(claimAgeText(25 * 3600_000)).toBe('25h00m');
  });
});

describe('SHARED_FILES', () => {
  it('is non-empty and has no duplicates', () => {
    expect(SHARED_FILES).toContain('docs/REPO-MAP.md');
    for (const f of SHARED_FILES) expect(f).toMatch(/^[\w./-]+$/);
    expect(new Set(SHARED_FILES).size).toBe(SHARED_FILES.length);
  });
});
