import { el } from '../dom';
import { titleForChapter, titleForRating } from './titles';

export const RESULTS_PLAYER_TITLE_ID = 'resultsPlayerTitle';
export const RESULTS_RANK_TITLE_ID = 'resultsRankTitle';

/** Cosmetic earned title row for the World Tour results screen; null before the first chapter has started. */
export function resultsTitleRow(chapter: number): HTMLElement | null {
  const earned = titleForChapter(chapter);
  if (!earned) return null;
  const row = el('p', 'playerTitle', `Title: ${earned}`);
  row.id = RESULTS_PLAYER_TITLE_ID;
  return row;
}

/** Rank title row from the ladder rating after the match; null while the ladder season is "" or the rating has no title. */
export function resultsRankRow(ladder: { readonly season: string; readonly rating: number }): HTMLElement | null {
  if (ladder.season === '') return null;
  const earned = titleForRating(ladder.rating);
  if (!earned) return null;
  const row = el('p', 'playerTitle', `Rank: ${earned}`);
  row.id = RESULTS_RANK_TITLE_ID;
  return row;
}
