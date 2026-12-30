/**
 * Ladder wiring for Online matches: after a match ends, load the ladder record from the save, apply `recordMatch`
 * and save it back; a result that cannot be saved is said once in the notice banner. No opponent rating is known online yet, so the opponent counts as RATING_START.
 * Step 2 of ideas/done/ladder-rating-persist-for-titles.md. Never throws.
 */
import { RESULTS_RANK_TITLE_ID, resultsRankRow } from '@ui/screens/results-title';
import { notify } from '../platform/storage/notices';
import type { Rebase, SaveStore } from '../platform/storage/save-store';
import { RATING_START, recordMatch, seasonId, type MatchResult } from './rating-elo';

/** The match result from `side`'s view; a winner that is not a team index (-1, null) is a draw (timeout with no winner). */
export function ladderResult(winner: number | null, side: 0 | 1): MatchResult {
  if (winner !== 0 && winner !== 1) return 'draw';
  return winner === side ? 'win' : 'loss';
}

const RATING_NOT_SAVED = 'Your Online rating could not be saved, so that match is not counted in it.';

export type Ladder = { readonly season: string; readonly rating: number };

/** Resolves to the ladder saved for this match (the same one on a repeat call), or null when nothing was saved. */
type LadderRecorder = (match: object | number, side: 0 | 1, winner: number | null) => Promise<Ladder | null>;

/** Shows the rank title row on `root` from the ladder saved after the match; replaces an earlier row, adds none without a title. */
export function showRankRow(root: HTMLElement, ladder: Ladder | null): void {
  root.querySelector(`#${RESULTS_RANK_TITLE_ID}`)?.remove();
  const row = ladder === null ? null : resultsRankRow(ladder);
  if (row) root.append(row);
}

/**
 * One recorder per screen; each match counts once (a forfeit status and an end can both fire). The screen passes the match
 * itself: the wire match id is one byte counted over every match the service starts, so a later match can carry it again.
 */
export function createLadderRecorder(store: () => SaveStore, wallNow: () => number): LadderRecorder {
  const done = new Map<object | number, Promise<Ladder | null>>();
  return (match, side, winner) => {
    const seen = done.get(match);
    if (seen) return seen;
    const run = record(side, winner);
    done.set(match, run);
    return run;
  };
  function lost(): null {
    notify(RATING_NOT_SAVED);
    return null;
  }
  async function record(side: 0 | 1, winner: number | null): Promise<Ladder | null> {
    try {
      const season = seasonId(new Date(wallNow()).toISOString());
      if (season === null) return null;
      const s = store();
      const loaded = await s.load();
      if (!loaded.ok) return lost();
      // Counted over the rating as stored when it is written: another tab may have saved since the read.
      const add: Rebase = (latest) => ({ ...latest, ladder: recordMatch(latest.ladder, season, RATING_START, ladderResult(winner, side)) });
      const saved = await s.save(add(loaded.value), add);
      return saved.ok ? { season: saved.value.ladder.season, rating: saved.value.ladder.rating } : lost();
    } catch {
      // Never break the match end screen.
      return lost();
    }
  }
}
