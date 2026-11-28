import type { CharacterId } from '@core/index';
import { heroProfile } from './hero-info';
import { lessonsFor } from './ability-lessons';

/** One row of a hero's move list on Help: name, kind word, what it does and what to try (words only). */
export interface HeroMoveLine {
  readonly name: string;
  readonly kind: string;
  readonly line: string;
  readonly tip: string;
}

/** The hero's moves with the "try it" lesson beside each (empty strings when a move has no lesson). */
export function heroMoveLines(id: CharacterId): HeroMoveLine[] {
  const chips = heroProfile(id).abilities;
  const lessons = lessonsFor(id);
  return chips.map((c, i) => ({ name: c.name, kind: c.kind, line: lessons[i]?.line ?? '', tip: lessons[i]?.tip ?? '' }));
}

/** "A fireball that flies straight at the foe. Try: line up your aim." (empty when the move has no lesson). */
export function moveNoteText(m: HeroMoveLine): string {
  if (m.line === '') return '';
  return m.tip === '' ? m.line : `${m.line} Try: ${m.tip}`;
}
