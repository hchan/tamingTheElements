import { el } from '../dom';
import { titleForChapter } from './titles';

/** Cosmetic earned title row for the World Tour results screen; null before the first chapter has started. */
export function resultsTitleRow(chapter: number): HTMLElement | null {
  const earned = titleForChapter(chapter);
  if (!earned) return null;
  const row = el('p', 'playerTitle', `Title: ${earned}`);
  row.id = 'resultsPlayerTitle';
  return row;
}
