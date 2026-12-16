import { describe, expect, it } from 'vitest';
import { ARCADE_RACES } from './arcade-pick';
import { canPair, MMR_START, pairingWindow, PAIR_BASE_WINDOW } from './hidden-mmr';
import { onlineSetup } from './online-pick';
import { recordMatch, seasonId, seasonResetRating, updateRating, newRecord } from './rating-elo';
import { stunBarView } from './stun-bar-model';
import { tourHour } from './tour-hour';

/** Cases added after hand mutations of these helpers stayed green (ideas/done/mutation-probe-game-app-helpers-2-1216.md). */
describe('hidden-mmr probes', () => {
  it('a gap exactly at the window still pairs, one more does not', () => {
    expect(canPair(1500, 1500 + PAIR_BASE_WINDOW, 0, 0)).toBe(true);
    expect(canPair(1500, 1500 + PAIR_BASE_WINDOW + 1, 0, 0)).toBe(false);
  });
  it('a part-second wait rounds down', () => {
    expect(pairingWindow(1.9)).toBe(PAIR_BASE_WINDOW + 10);
  });
});

describe('rating-elo probes', () => {
  it('rounds a rating to the nearest integer, not down', () => {
    expect(updateRating(1500, 1400, 'loss')).toBe(1480); // 1479.52
  });
  it('accepts month 12 and rejects 13', () => {
    expect(seasonId('2026-12-01')).toBe('2026-S4');
    expect(seasonId('2026-13-01')).toBeNull();
  });
  it('season reset rounds a half up', () => {
    expect(seasonResetRating(MMR_START + 1)).toBe(MMR_START + 1);
  });
  it('a newer season resets and an older one never rewinds', () => {
    const rec = { ...newRecord('2026-S1'), rating: 1700 };
    expect(recordMatch(rec, '2026-S2', 1700, 'draw').season).toBe('2026-S2');
    expect(recordMatch(rec, '2025-S4', 1700, 'draw').season).toBe('2026-S1');
  });
});

describe('stun-bar-model probes', () => {
  it('a dizzy state with an unknown total shows a full bar', () => {
    expect(stunBarView({ value: 0, max: 10, dizzyTicks: 5, dizzyTotalTicks: 0 }).fill).toBe(1);
  });
});

describe('tour-hour probes', () => {
  it('pins the favoured element of each hour and wraps the index both ways', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((i) => tourHour(i).favours)).toEqual([
      'air', 'air', 'fire', 'fire', 'earth', 'earth', 'water', 'water',
    ]);
    expect(tourHour(8)).toBe(tourHour(0));
    expect(tourHour(-1)).toBe(tourHour(7));
  });
  it('the eclipse sits at noon', () => {
    expect(tourHour(8, 'void').clock).toBe(12);
  });
});

describe('online-pick probes', () => {
  it('a host with no bench keeps the joiner bench out of the setup', () => {
    const [r0, r1, r2, r3] = ARCADE_RACES as unknown as (typeof ARCADE_RACES)[number][];
    const s = onlineSetup({ race: r0 as never, seed: 1 }, { race: r1 as never, bench: [r2, r3] as never, seed: 0 });
    expect(s.p1).toHaveLength(1);
    expect(s.p2).toHaveLength(1);
  });
});
