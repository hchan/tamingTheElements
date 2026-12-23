import { describe, expect, it } from 'vitest';
import { caseOfDay, ROTATING_CASES, runsToday } from '../e2e/support/online-result-rotation';

const DAY = 86_400_000;

describe('online-result rotation picker', () => {
  it('runs exactly one rotating case per UTC day and cycles through all of them', () => {
    const seen = new Set<string>();
    for (let d = 0; d < 6; d++) {
      const now = 20_000 * DAY + d * DAY + 123_456;
      const running = ROTATING_CASES.filter((c) => runsToday(c, now, false));
      expect(running).toHaveLength(1);
      seen.add(running[0] as string);
    }
    expect(seen.size).toBe(ROTATING_CASES.length);
  });

  it('is stable within a UTC day and the full flag runs every case', () => {
    expect(caseOfDay(5 * DAY)).toBe(caseOfDay(6 * DAY - 1));
    for (const c of ROTATING_CASES) expect(runsToday(c, 7 * DAY, true)).toBe(true);
  });
});
