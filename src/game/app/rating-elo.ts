/**
 * Ladder rating (Elo) for Online play. Pure: no clock, no storage, no network.
 * The caller passes the date; nothing here reads the time. See
 * ideas/done/wow-arena-ladder-seasons.md.
 */

export const RATING_START = 1500;
export const RATING_K = 32;
export const RATING_FLOOR = 0;
/** A new season pulls a rating this fraction (percent) of the way back to the start. */
export const SEASON_RESET_PERCENT = 50;

export type MatchResult = 'win' | 'loss' | 'draw';

/** Expected score of `rating` against `opponent`, in [0, 1]. */
export function expectedScore(rating: number, opponent: number): number {
  return 1 / (1 + Math.pow(10, (opponent - rating) / 400));
}

const SCORE: Record<MatchResult, number> = { win: 1, loss: 0, draw: 0.5 };

/** New rating after one match, rounded to an integer and clamped to the floor. */
export function updateRating(rating: number, opponent: number, result: MatchResult, k: number = RATING_K): number {
  const next = rating + k * (SCORE[result] - expectedScore(rating, opponent));
  return Math.max(RATING_FLOOR, Math.round(next));
}

/** Both sides' new ratings for one match; `result` is from `a`'s view. */
export function updatePair(a: number, b: number, result: MatchResult): { a: number; b: number } {
  const flipped: MatchResult = result === 'win' ? 'loss' : result === 'loss' ? 'win' : 'draw';
  return { a: updateRating(a, b, result), b: updateRating(b, a, flipped) };
}

/**
 * Season id from an ISO date string ("YYYY-MM-DD..."), three-month seasons:
 * "2026-S1" is Jan-Mar. Returns null for text that is not a date.
 */
export function seasonId(isoDate: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!m) return null;
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${m[1] ?? ''}-S${String(Math.floor((month - 1) / 3) + 1)}`;
}

/** Rating carried into a new season (soft reset toward the start). */
export function seasonResetRating(rating: number): number {
  const kept = (rating * (100 - SEASON_RESET_PERCENT) + RATING_START * SEASON_RESET_PERCENT) / 100;
  return Math.round(kept);
}

export interface LadderRecord {
  readonly season: string;
  readonly rating: number;
  readonly wins: number;
  readonly losses: number;
}

export function newRecord(season: string): LadderRecord {
  return { season, rating: RATING_START, wins: 0, losses: 0 };
}

/** Apply one result; a record from an older season is soft-reset first; an older `season` argument never rewinds. Draws change rating only. */
export function recordMatch(rec: LadderRecord, season: string, opponent: number, result: MatchResult): LadderRecord {
  // Season ids sort as strings; a clock that moved back keeps the record's season.
  const newer = season > rec.season;
  const base: LadderRecord =
    rec.season === season || !newer ? rec : { season, rating: seasonResetRating(rec.rating), wins: 0, losses: 0 };
  return {
    season: base.season,
    rating: updateRating(base.rating, opponent, result),
    wins: base.wins + (result === 'win' ? 1 : 0),
    losses: base.losses + (result === 'loss' ? 1 : 0),
  };
}

/** Read-only text for a profile line, e.g. "Rating 1516 (3-1)". */
export function ratingLine(rec: LadderRecord): string {
  return `Rating ${String(rec.rating)} (${String(rec.wins)}-${String(rec.losses)})`;
}
