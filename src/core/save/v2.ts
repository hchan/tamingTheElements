import { newEmptyStateV1, type SaveBaseV1 } from './v1';

export const SAVE_SCHEMA_VERSION = 2;

/** Rating start; the game's rating-elo.ts RATING_START must equal it (pinned by a test there). */
export const LADDER_START_RATING = 1500;

/** Structurally the game's `LadderRecord` (src/game/app/rating-elo.ts); core cannot import game code. */
export interface LadderRecordV2 {
  /** Season id such as "2026-S1"; "" until the first rated match (recordMatch soft-resets on a new season). */
  season: string;
  rating: number;
  wins: number;
  losses: number;
}

export function newLadderRecord(): LadderRecordV2 {
  return { season: '', rating: LADDER_START_RATING, wins: 0, losses: 0 };
}

/** v2 is v1 plus the Online ladder record and the World Tour clear counter (inputs for rank titles). */
export interface SaveV2 extends SaveBaseV1 {
  schemaVersion: 2;
  ladder: LadderRecordV2;
  /** How many times the World Tour was cleared. */
  tourClears: number;
}

export function newEmptyState(): SaveV2 {
  return { ...newEmptyStateV1(), schemaVersion: 2, ladder: newLadderRecord(), tourClears: 0 };
}
