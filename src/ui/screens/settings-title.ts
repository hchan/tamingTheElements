import { el } from '../dom';
import { titleForChapter } from './titles';

/** Cosmetic earned title row for the Settings header; null before the first chapter has started. */
export function settingsTitleRow(chapter: number): HTMLElement | null {
  const earned = titleForChapter(chapter);
  if (!earned) return null;
  const row = el('p', 'playerTitle', `Title: ${earned}`);
  row.id = 'settingsPlayerTitle';
  return row;
}
