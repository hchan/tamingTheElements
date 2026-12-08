/**
 * Hidden matchmaking rating (MMR), separate from the visible ladder rating in rating-elo.ts. Pure: no clock, no storage,
 * no network. The visible rank may be soft-reset each season; the hidden rating is never shown and never reset, so
 * pairing stays honest. New players move fast (high K) and settle as games accumulate.
 * See ideas/done/wow-matchmaking-hidden-mmr.md.
 */
import { expectedScore, RATING_FLOOR, RATING_START, type MatchResult } from './rating-elo';

export const MMR_START = RATING_START;
/** K by games played: provisional players swing most. */
export const MMR_K_PROVISIONAL = 48;
export const MMR_K_SETTLED = 24;
/** Games before the settled K applies. */
export const MMR_PROVISIONAL_GAMES = 10;
/** Pairing window: base half-width, plus growth per second waited, capped. */
export const PAIR_BASE_WINDOW = 100;
const PAIR_WINDOW_PER_SECOND = 10;
export const PAIR_MAX_WINDOW = 500;

interface HiddenMmr {
  readonly mmr: number;
  readonly games: number;
}

export function newHiddenMmr(): HiddenMmr {
  return { mmr: MMR_START, games: 0 };
}

export function mmrK(games: number): number {
  return games < MMR_PROVISIONAL_GAMES ? MMR_K_PROVISIONAL : MMR_K_SETTLED;
}

const SCORE: Record<MatchResult, number> = { win: 1, loss: 0, draw: 0.5 };

/** New hidden rating after one match against an opponent's hidden MMR (integer, floored). */
export function updateHiddenMmr(self: HiddenMmr, opponentMmr: number, result: MatchResult): HiddenMmr {
  const delta = mmrK(self.games) * (SCORE[result] - expectedScore(self.mmr, opponentMmr));
  return { mmr: Math.max(RATING_FLOOR, Math.round(self.mmr + delta)), games: self.games + 1 };
}

/** Absolute hidden-rating gap between two players. */
export function pairingDistance(a: number, b: number): number {
  return Math.abs(a - b);
}

/** Acceptable gap for a player who has waited `waitedSeconds`; widens so nobody queues forever. */
export function pairingWindow(waitedSeconds: number): number {
  const waited = Number.isFinite(waitedSeconds) ? Math.max(0, Math.floor(waitedSeconds)) : 0;
  const w = PAIR_BASE_WINDOW + PAIR_WINDOW_PER_SECOND * waited;
  return Math.min(PAIR_MAX_WINDOW, w);
}

/** True when the gap fits the wider of the two players' windows (the longer waiter decides). */
export function canPair(a: number, b: number, waitedA: number, waitedB: number): boolean {
  const window = Math.max(pairingWindow(waitedA), pairingWindow(waitedB));
  return pairingDistance(a, b) <= window;
}
