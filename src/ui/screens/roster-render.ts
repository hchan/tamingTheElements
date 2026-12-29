import { getCharacter, type CharacterId } from '@core/index';
import { assistLabel, assistVariantCount } from './assist-label';
import { el } from '../dom';
import { abilitiesSpeech, abilityChips } from './hero-abilities';
import type * as model from './pick-model';
import { heroLife, heroSpeed, shortName } from './roster-hero-info';
import type { StackRow, TeamStack } from './team-stack';

/** Rendering of the hero picker: stack rows, grid tile chips and row element tags. Reads the view state, owns none. */

type SideIx = 0 | 1;

/** Class names of the pick-chip and cursor slots on a grid tile (created in roster-view, found here). */
export const VS_FLAGS_CLASS = 'vsFlags';
export const VS_CURSORS_CLASS = 'vsCursors';

/** The part of the picker state the renderers read. */
export interface RenderView {
  readonly o: { readonly sides: readonly [readonly string[], readonly string[]]; readonly rowId?: (name: string) => string; readonly difficulty?: (side: SideIx) => number; readonly assistFields?: readonly string[] };
  readonly teams: readonly [model.Team, model.Team];
  readonly cursor: readonly [number, number];
  readonly aim: SideIx;
  readonly focus: number;
  readonly order: readonly CharacterId[];
  readonly tiles: readonly HTMLButtonElement[];
  readonly stacks: readonly [TeamStack, TeamStack];
}

/** Who a side is: "Player 1/2" in local play, else "You" / "The computer". */
export const sideNameOf = (local: boolean, s: SideIx): string => (local ? `Player ${String(s + 1)}` : s === 0 ? 'You' : 'The computer');

/** The same inside a sentence: "you" / "the computer" ("Player 1/2" is a name and keeps its capital). */
export const sideWithinOf = (local: boolean, s: SideIx): string => (local ? sideNameOf(local, s) : s === 0 ? 'you' : 'the computer');

const SIDES = [0, 1] as const;

/**
 * The rows of one side's stack. The assist line shows only where a picked variant is read: Player 1's side of a Versus team fight
 * (`assistFields`, 2 or more heroes), never in 1v1 or local two-player (no assist there, `arcadeSetup`).
 */
export function stackRows(c: RenderView, s: SideIx, local = false): StackRow[] {
  const team = c.teams[s];
  const size = Math.max(1, team.slots.length);
  const assists = s === 0 && c.o.assistFields !== undefined && size > 1 && !local;
  // Both sides fight at side 1's team size, though the computer only shows its starter here (its partners are drawn later).
  const fighting = Math.max(1, c.teams[0].slots.length);
  const target = team.ready || c.aim !== s ? -1 : team.slots.findIndex((x) => x === null || !x.mine);
  return c.o.sides[s].map((name, i): StackRow => {
    const id = c.o.rowId?.(name) ?? `roster-${name}`;
    const slot = team.slots[i];
    if (i >= team.slots.length) return { state: 'empty', id, hidden: true };
    if (!slot) return { state: 'empty', id, pressed: i === target };
    const hero = slot.hero as CharacterId;
    return {
      state: slot.mine ? 'mine' : 'suggested',
      id,
      pressed: i === target,
      hero: {
        id: hero,
        name: shortName(hero),
        element: getCharacter(hero).element,
        stats: `HP ${String(heroLife(hero, fighting, c.o.difficulty?.(s) ?? 1))} · Spd ${String(heroSpeed(hero))}`,
        abilities: abilityChips(hero).map((a) => ({ mark: a.mark, title: `${a.name} (${a.kind})` })),
        abilitiesTitle: abilitiesSpeech(hero),
        assist: assists ? assistLabel(hero) : undefined,
        assistVariants: assists ? assistVariantCount(hero) : 0,
      },
    };
  });
}

/** The tiles carry a chip per slot a hero fills ("P1 1", "AI 2": text, never colour alone) and each cursor. */
export function renderTiles(c: RenderView, local: boolean): void {
  c.tiles.forEach((t, i) => {
    const id = c.order[i] as string;
    const flags = t.querySelector<HTMLElement>(`.${VS_FLAGS_CLASS}`);
    let any = false;
    const flagged = [false, false];
    if (flags) {
      flags.textContent = '';
      for (const s of SIDES) {
        c.teams[s].slots.forEach((slot, k) => {
          if (!slot?.mine || slot.hero !== id) return;
          const chip = el('span', `vsChip ${s === 0 ? 'vsP1' : 'vsP2'}`);
          const word = s === 0 ? (local ? 'P1' : 'You') : local ? 'P2' : 'AI';
          const vis = el('span', undefined, `${word} ${String(k + 1)}`);
          vis.setAttribute('aria-hidden', 'true');
          chip.append(vis, el('span', 'srOnly', `${sideNameOf(local, s)}, hero ${String(k + 1)}`));
          flags.append(chip);
          flagged[s] = true;
          any = true;
        });
      }
      flags.hidden = !any;
    }
    t.setAttribute('aria-pressed', String(any));
    t.classList.toggle('selectedGarrisonRow', any);
    // The card whose hero the details panel shows is the one "current" card for assistive tech (hover and the cursor both move it).
    if (c.focus === i) t.setAttribute('aria-current', 'true');
    else t.removeAttribute('aria-current');
    t.classList.toggle('vsCursor1', c.cursor[0] === i);
    t.classList.toggle('vsCursor2', local && c.cursor[1] === i);
    const cur = t.querySelector<HTMLElement>(`.${VS_CURSORS_CLASS}`);
    if (cur) {
      cur.textContent = '';
      // A side already shown by its pick chip ("You 1") gets no second "You" chip from its cursor: the tile border marks the cursor.
      if (c.cursor[0] === i && !flagged[0]) cur.append(el('span', 'vsChip vsP1', local ? 'P1' : 'You'));
      if (local && c.cursor[1] === i && !flagged[1]) cur.append(el('span', 'vsChip vsP2', 'P2'));
    }
  });
}

/** Each filled stack row carries its hero's element (the confirm sound follows it); an empty row carries none. */
export function tagRows(c: RenderView): void {
  for (const s of SIDES) {
    c.o.sides[s].forEach((name, i) => {
      const id = c.o.rowId?.(name) ?? `roster-${name}`;
      const btn = c.stacks[s].el.querySelector<HTMLElement>(`[id="${id}"]`);
      const hero = c.teams[s].slots[i]?.hero;
      if (!btn) return;
      if (hero) btn.dataset['element'] = getCharacter(hero as CharacterId).element;
      else delete btn.dataset['element'];
    });
  }
}
