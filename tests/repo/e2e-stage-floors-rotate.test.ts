import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stageFloorRuns, stageFloorSlot } from '../e2e/support/stage-floor-slot';

const DAY = 86_400_000;
const t0 = Date.UTC(2026, 11, 23, 12);
const runs = (now: number, full = false): number[] => [0, 1, 2, 3].filter((i) => stageFloorRuns(i, 4, now, full));

describe('arcade stage floors rotate one case per UTC day', () => {
  it('runs exactly one case, the same all day', () => {
    const start = Math.floor(t0 / DAY) * DAY;
    expect(runs(t0)).toHaveLength(1);
    expect(runs(start)).toEqual(runs(start + DAY - 1));
    expect(runs(t0)).toEqual([stageFloorSlot(t0, 4)]);
  });
  it('covers all four cases within four days', () => {
    expect([0, 1, 2, 3].flatMap((d) => runs(t0 + d * DAY)).sort()).toEqual([0, 1, 2, 3]);
  });
  it('FULL runs every case', () => {
    expect(runs(t0, true)).toEqual([0, 1, 2, 3]);
  });
  it('both spec files register their cases through the picker', () => {
    for (const f of ['arcade-stage-floors', 'arcade-stage-floors-rest']) {
      expect(readFileSync(`tests/e2e/${f}.spec.ts`, 'utf8')).toContain('stageFloorRunsNow(');
    }
  });
});
