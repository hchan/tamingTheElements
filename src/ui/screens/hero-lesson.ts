import type { CharacterId } from '@core/menu-index';
import { el } from '../dom';
import { lessonsFor } from './ability-lessons';
import { heroProfile } from './hero-info';

/**
 * "Learn this hero": a collapsed block under the hero panel's abilities with the try-it tip for each ability box (from
 * `ability-lessons.ts`). Offered, never forced: it is a closed <details>. Returns undefined when the hero has no lesson text.
 */
export function heroLessonBlock(id: CharacterId): HTMLElement | undefined {
  const lessons = lessonsFor(id);
  const names = heroProfile(id).abilities;
  const rows = lessons.flatMap((lesson, i) => (lesson ? [{ lesson, name: names[i]?.name ?? lesson.abilityId, key: names[i]?.key ?? '' }] : []));
  if (rows.length === 0) return undefined;
  const box = el('details', 'heroLesson');
  box.append(el('summary', 'heroLessonTitle', 'Learn this hero'));
  const list = el('ul', 'heroLessonList');
  for (const r of rows) {
    const li = el('li', 'heroLessonRow');
    const head = el('p', 'heroLessonName');
    head.append(el('b', undefined, r.name), ` (${r.key})`);
    li.append(head, el('p', 'heroLessonLine', r.lesson.line), el('p', 'heroLessonTip', `Try: ${r.lesson.tip}`));
    list.append(li);
  }
  box.append(list);
  return box;
}
