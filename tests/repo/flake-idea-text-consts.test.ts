import { describe, expect, it } from 'vitest';
import { ideaText, MIN_RATE, NIGHTS_KEPT, STREAK, type Night } from '../../tools/ci/flake-idea';

describe('flake idea text matches its constants', () => {
  it('constants are sane', () => {
    expect(MIN_RATE).toBeGreaterThan(0);
    expect(MIN_RATE).toBeLessThanOrEqual(1);
    expect(Number.isInteger(STREAK)).toBe(true);
    expect(STREAK).toBeGreaterThanOrEqual(1);
    expect(STREAK).toBeLessThanOrEqual(NIGHTS_KEPT);
  });

  it('wording and table rows follow STREAK and MIN_RATE', () => {
    const last: Night[] = Array.from({ length: STREAK }, (_, i) => ({
      date: `2026-01-0${String(i + 1)}`,
      runs: 10,
      passes: 5,
    }));
    const text = ideaText('tests/e2e/x.spec.ts', last, '2026-01-01');
    const pct = String(Math.round(MIN_RATE * 100));
    expect(text).toContain(`under ${pct}%`);
    expect(text).toContain(`above ${pct}%`);
    expect(text).toContain(`last ${String(STREAK)} nights`);
    expect(text).toContain(`${String(STREAK)} clean nights`);
    expect(text.match(/^\| \d{4}-\d{2}-\d{2} \|/gm)).toHaveLength(STREAK);
  });
});
