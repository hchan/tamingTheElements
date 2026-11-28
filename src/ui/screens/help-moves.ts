import { CHARACTERS, isLegacyCharacter, isReleased, type CharacterId } from '@core/menu-index';
import { el } from '../dom';
import { heroMoveLines, moveNoteText } from './help-hero-moves';
import { ELEMENT_ORDER, heroProfile, heroesByElement } from './hero-info';

export interface HeroMoves {
  readonly id: CharacterId;
  readonly name: string;
  readonly element: string;
  readonly moves: readonly { readonly name: string; readonly kind: string }[];
}

/** One line under the panel heading. */
export const MOVES_INTRO = 'Every hero\'s abilities, by element. Open a hero to see what each move is.';

/** The playable heroes (legacy plus released), grouped by element, with ability names and kinds from the shared data. */
export function heroMoves(): HeroMoves[] {
  const ids = CHARACTERS.filter((c) => ELEMENT_ORDER.includes(c.element) && (isLegacyCharacter(c.id) || isReleased(c.id))).map((c) => c.id);
  return heroesByElement(ids).map((id) => {
    const p = heroProfile(id);
    return { id, name: p.name, element: p.element, moves: p.abilities.map((a) => ({ name: a.name, kind: a.kind })) };
  });
}

/** Body of the Moves panel: one native `details` per hero (keyboard and gamepad focus reach each `summary`). */
export function movesBody(): Node[] {
  const out: Node[] = [el('p', undefined, MOVES_INTRO)];
  for (const h of heroMoves()) {
    const d = el('details', 'helpHero');
    d.dataset.hero = h.id;
    d.append(el('summary', 'helpHeroSummary', `${h.name} (${h.element})`));
    const dl = el('dl', 'helpMoveList');
    for (const m of heroMoveLines(h.id)) {
      dl.append(el('dt', 'helpMoveName', m.name.toLowerCase() === m.kind.toLowerCase() ? m.name : `${m.name}, ${m.kind.toLowerCase()}`));
      if (m.line !== '') dl.append(el('dd', 'helpMoveNote', moveNoteText(m)));
    }
    d.append(dl);
    out.push(d);
  }
  return out;
}
