import { describe, expect, it } from 'vitest';
import { awakeMs, type Span } from '../../tools/ci/detect-logic';

const t = (h: number, m = 0): string => `2026-12-01T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`;
const at = (h: number, m = 0): number => Date.parse(t(h, m));
const MIN = 60_000;

describe('awakeMs', () => {
  it('is 0 with no spans', () => {
    expect(awakeMs(at(8), at(12), [])).toBe(0);
  });

  it('counts a span fully inside the range', () => {
    const awake: Span[] = [[t(9), t(10)]];
    expect(awakeMs(at(8), at(12), awake)).toBe(60 * MIN);
  });

  it('counts only the overlap when the span starts before the range', () => {
    expect(awakeMs(at(9), at(12), [[t(8), t(10)]])).toBe(60 * MIN);
  });

  it('counts only the overlap when the span ends after the range', () => {
    expect(awakeMs(at(8), at(10), [[t(9, 30), t(12)]])).toBe(30 * MIN);
  });

  it('is clipped to the range when the span covers it', () => {
    expect(awakeMs(at(9), at(10), [[t(7), t(13)]])).toBe(60 * MIN);
  });

  it('is 0 for spans that only touch the range or lie outside it', () => {
    expect(awakeMs(at(10), at(12), [[t(8), t(10)]])).toBe(0);
    expect(awakeMs(at(8), at(10), [[t(10), t(12)]])).toBe(0);
    expect(awakeMs(at(8), at(9), [[t(11), t(12)]])).toBe(0);
  });

  it('sums two spans', () => {
    expect(awakeMs(at(8), at(18), [[t(9), t(10)], [t(14), t(14, 30)]])).toBe(90 * MIN);
  });
});
