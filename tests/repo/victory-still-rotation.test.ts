import { describe, expect, it } from 'vitest';
import { PINNED, ROTATION_SLOTS, fightsFor } from '../e2e/support/victory-still-rotation';

// The victory-still e2e spec was deleted (e2e-trophy-c2-delete-covered-1223); the rotation helper still serves arcade-trap.spec.ts.
const IDS = ['glimmaw-win', 'umbrel-win', 'umbrel-ko', 'nykra-ko', 'hyalia-win', 'hyalia-lose', 'fiara-collapse', 'rokcore-collapse', 'curomo-victory', 'sindarosa-ko'];

describe('victory-still UTC-day rotation', () => {
  it('the pins exist among the fight ids', () => {
    expect(IDS.length).toBeGreaterThanOrEqual(10);
    for (const p of PINNED) expect(IDS, p).toContain(p);
    expect(PINNED).toContain('nykra-ko');
  });
  it('the same day gives the same subset, a strict subset by default', () => {
    expect(fightsFor(IDS, 20_000, false)).toEqual(fightsFor(IDS, 20_000, false));
    expect(fightsFor(IDS, 20_000, false).length).toBeLessThan(IDS.length);
  });
  it('pinned fights run every day', () => {
    for (let d = 0; d < 2 * ROTATION_SLOTS; d++) for (const p of PINNED) expect(fightsFor(IDS, 20_000 + d, false)).toContain(p);
  });
  it('the union over ROTATION_SLOTS consecutive days covers every fight', () => {
    for (const start of [0, 20_445, 20_446, 20_447]) {
      const seen = new Set<string>();
      for (let d = 0; d < ROTATION_SLOTS; d++) fightsFor(IDS, start + d, false).forEach((i) => seen.add(i));
      expect([...seen].sort()).toEqual([...IDS].sort());
    }
  });
  it('FULL runs all fights', () => {
    expect(fightsFor(IDS, 20_000, true)).toEqual(IDS);
  });
});
