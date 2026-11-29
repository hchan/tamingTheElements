import { describe, expect, it } from 'vitest';
import {
  RATING_START,
  expectedScore,
  newRecord,
  ratingLine,
  recordMatch,
  seasonId,
  seasonResetRating,
  updatePair,
  updateRating,
} from './rating-elo';

describe('rating-elo', () => {
  it('starts at 1500 and equal ratings expect 0.5', () => {
    expect(RATING_START).toBe(1500);
    expect(expectedScore(1500, 1500)).toBe(0.5);
  });
  it('equal-rated win gains K/2, loss loses K/2, draw is flat', () => {
    expect(updateRating(1500, 1500, 'win')).toBe(1516);
    expect(updateRating(1500, 1500, 'loss')).toBe(1484);
    expect(updateRating(1500, 1500, 'draw')).toBe(1500);
  });
  it('upset wins pay more than expected wins', () => {
    expect(updateRating(1400, 1800, 'win') - 1400).toBeGreaterThan(updateRating(1800, 1400, 'win') - 1800);
  });
  it('pair updates are near zero-sum and never go below zero', () => {
    const p = updatePair(1500, 1700, 'win');
    expect(Math.abs(p.a + p.b - 3200)).toBeLessThanOrEqual(1);
    expect(updateRating(0, 3000, 'loss')).toBe(0);
  });
  it('season id is quarterly and rejects junk', () => {
    expect(seasonId('2026-01-01')).toBe('2026-S1');
    expect(seasonId('2026-03-31T23:00:00Z')).toBe('2026-S1');
    expect(seasonId('2026-11-29')).toBe('2026-S4');
    expect(seasonId('2026-13-01')).toBeNull();
    expect(seasonId('soon')).toBeNull();
  });
  it('soft-resets toward 1500 on a new season', () => {
    expect(seasonResetRating(1900)).toBe(1700);
    expect(seasonResetRating(1100)).toBe(1300);
  });
  it('records results, resets on a new season, and formats a line', () => {
    let r = newRecord('2026-S3');
    r = recordMatch(r, '2026-S3', 1500, 'win');
    r = recordMatch(r, '2026-S3', 1500, 'loss');
    // 1516 after the win, then 1516 + 32 * (0 - 0.523) rounds to 1499
    expect(r).toMatchObject({ wins: 1, losses: 1, rating: 1499 });
    r = recordMatch({ ...r, rating: 1700 }, '2026-S4', 1600, 'win');
    expect(r.season).toBe('2026-S4');
    expect(r.wins).toBe(1);
    expect(r.rating).toBeGreaterThan(1600);
    expect(ratingLine(r)).toBe(`Rating ${String(r.rating)} (1-0)`);
  });
});
