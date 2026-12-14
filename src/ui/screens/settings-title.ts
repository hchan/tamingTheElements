import { el } from '../dom';
import { nextRatingStep, titleForChapter, titleForRating } from './titles';

const plural = (n: number, one: string, many: string): string => `${String(n)} ${n === 1 ? one : many}`;

/** Rating detail row; null while the ladder season is "" or the rating is not finite. */
export function settingsRatingRow(ladder: {
  readonly season: string;
  readonly rating: number;
  readonly wins: number;
  readonly losses: number;
}): HTMLElement | null {
  if (ladder.season === '' || !Number.isFinite(ladder.rating)) return null;
  const next = nextRatingStep(ladder.rating);
  const parts = [
    `Online rating ${String(ladder.rating)}`,
    plural(ladder.wins, 'win', 'wins'),
    plural(ladder.losses, 'loss', 'losses'),
    `season ${ladder.season}`,
  ];
  if (next) parts.push(`next rank ${next.title} at ${String(next.at)}`);
  const row = el('p', 'playerTitle', parts.join(', '));
  row.id = 'settingsRatingRow';
  return row;
}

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
