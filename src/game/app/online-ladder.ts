/**
 * Ladder wiring for Online matches: after a match ends, load the ladder record from the save, apply `recordMatch`
 * and save it back. No opponent rating is known online yet, so the opponent counts as RATING_START.
 * Step 2 of ideas/done/ladder-rating-persist-for-titles.md. Never throws: a failed load or save skips the update.
 */
import type { SaveStore } from '../platform/storage/save-store';
import { RATING_START, recordMatch, seasonId, type MatchResult } from './rating-elo';

/** The match result from `side`'s view; a winner that is not a team index (-1, null) is a draw (timeout with no winner). */
export function ladderResult(winner: number | null, side: 0 | 1): MatchResult {
  if (winner !== 0 && winner !== 1) return 'draw';
  return winner === side ? 'win' : 'loss';
}

export type LadderRecorder = (matchId: number, side: 0 | 1, winner: number | null) => Promise<void>;

/** One recorder per screen; each match id counts once (a forfeit status and an end can both fire). */
export function createLadderRecorder(store: () => SaveStore, wallNow: () => number): LadderRecorder {
  const done = new Set<number>();
  return async (matchId, side, winner) => {
    if (done.has(matchId)) return;
    done.add(matchId);
    try {
      const season = seasonId(new Date(wallNow()).toISOString());
      if (season === null) return;
      const s = store();
      const loaded = await s.load();
      if (!loaded.ok) return;
      const ladder = recordMatch(loaded.value.ladder, season, RATING_START, ladderResult(winner, side));
      await s.save({ ...loaded.value, ladder });
    } catch {
      // The rating is a nicety: never break the match end screen.
    }
  };
}
