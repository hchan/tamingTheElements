import { el } from '../dom';
import { titleForChapter, titleForRating } from './titles';

/** Cosmetic earned title row for the Settings header; null before the first chapter has started. */
export function settingsTitleRow(chapter: number): HTMLElement | null {
  const earned = titleForChapter(chapter);
  if (!earned) return null;
  const row = el('p', 'playerTitle', `Title: ${earned}`);
  row.id = 'settingsPlayerTitle';
  return row;
}

/** Rank title row from the saved ladder rating; null while the ladder season is "" or the rating has no title. */
export function settingsRankRow(ladder: { readonly season: string; readonly rating: number }): HTMLElement | null {
  if (ladder.season === '') return null;
  const earned = titleForRating(ladder.rating);
  if (!earned) return null;
  const row = el('p', 'playerTitle', `Rank: ${earned}`);
  row.id = 'settingsRankTitle';
  return row;
}
