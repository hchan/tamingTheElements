import type { CharacterId } from '@core/menu-index';
import { isHeroLessonDone, markHeroLessonDone } from '../../game/platform/hero-lesson-done';
import { getBindings, type Bindings } from '../../game/platform/input/bindings';
import { getPadOverrides } from '../../game/platform/input/pad-bindings';
import { el, navigateHash } from '../dom';
import { lessonsFor, promptFor } from './ability-lessons';
import { heroProfile } from './hero-info';

/** CSS class of the "Done" chip on a hero grid tile. */
export const HERO_TILE_DONE_CLASS = 'heroTileDone';

/**
 * "Learn this hero": a collapsed block under the hero panel's abilities with the try-it tip for each ability box (from
 * `ability-lessons.ts`). Opening it marks the lesson done (a "Done" chip, kept in localStorage). Offered, never forced: it is a closed <details>. Returns undefined when the hero has no lesson text.
 */
export function heroLessonBlock(id: CharacterId, bindings: Bindings = getBindings()): HTMLElement | undefined {
  const lessons = lessonsFor(id);
  const names = heroProfile(id).abilities;
  const rows = lessons.flatMap((lesson, i) => (lesson ? [{ lesson, name: names[i]?.name ?? lesson.abilityId, slot: i === 0 ? (0 as const) : (1 as const) }] : []));
  if (rows.length === 0) return undefined;
  const pad = getPadOverrides();
  const box = el('details', 'heroLesson');
  const summary = el('summary', 'heroLessonTitle', 'Learn this hero');
  const chip = el('span', 'heroLessonDone', 'Done');
  chip.hidden = !isHeroLessonDone(id);
  summary.append(' ', chip);
  box.append(summary);
  // Opening the block counts as having read the lesson; it never gets forced.
  box.addEventListener('toggle', () => {
    if (!box.open) return;
    markHeroLessonDone(id);
    chip.hidden = false;
    // The hero grid tile (if built) gets its chip now too.
    for (const t of document.querySelectorAll<HTMLElement>('.heroTile')) {
      if (t.dataset['hero'] === id && !t.querySelector(`.${HERO_TILE_DONE_CLASS}`)) t.append(tileDoneChip());
    }
  });
  const list = el('ul', 'heroLessonList');
  for (const r of rows) {
    const li = el('li', 'heroLessonRow');
    const head = el('p', 'heroLessonName');
    head.append(el('b', undefined, r.name), ` (${promptFor(r.slot, bindings, pad)})`);
    li.append(head, el('p', 'heroLessonLine', r.lesson.line), el('p', 'heroLessonTip', `Try: ${r.lesson.tip}`));
    if (r.lesson.counter) li.append(el('p', 'heroLessonCounter', `Watch: ${r.lesson.counter}`));
    list.append(li);
  }
  box.append(list, practiseButton(id));
  return box;
}

/** Small "Done" chip on a hero grid tile (visible text, so it never relies on colour alone). */
export function tileDoneChip(): HTMLElement {
  return el('span', HERO_TILE_DONE_CLASS, 'Done');
}

/** "Practise": opens the hero's drill (`#tutorial?hero=<slug>`, app/tutorial.ts) against a practice foe. */
function practiseButton(id: CharacterId): HTMLButtonElement {
  const b = el('button', 'heroPractise', 'Practise');
  b.type = 'button';
  b.setAttribute('aria-label', `Practise ${heroProfile(id).name}`);
  b.addEventListener('click', () => {
    navigateHash(`tutorial?hero=${id}`);
  });
  return b;
}
