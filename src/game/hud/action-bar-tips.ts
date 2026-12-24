import { Cmd, MINION_HERO_ROWS, MINION_ROWS, MOTE_SWARM_NAME, MOTE_SWARM_OWNER, SIGNATURE_TRAP_TEXT, RUN_AWAY_DESCRIPTION, RUN_AWAY_NAME, RUN_TOWARDS_DESCRIPTION, RUN_TOWARDS_NAME } from '@core/index';
import { LOGICAL_WIDTH as LOGICAL_W } from '../boot/viewport';
import { COMMON_EFFECT, HERO_EFFECT, elementalEffect, elementalTitle } from '../platform/ability-text';
import { describeWithGrab } from './grab-tip';
import { abilityDefOfSprite, abilityNameOfSprite, trapNameOfElement, trapTextOfElement } from './kit-names';
import { SNAG_SPRITE, type ActionSlot, type SlotKind } from './action-bar-types';
import { ceilSecs } from './stun-secs';

const ELEMENT_BY_KIND = ['void', 'fire', 'water', 'earth', 'air'] as const;

/** The plain title of each slot kind that has one fixed name (ability depends on its command; trap, elemental and run refine theirs in the tip). */
const KIND_TITLE: Record<Exclude<SlotKind, 'ability'>, string> = {
  capture: 'Snag',
  swap: 'Tag',
  trap: 'Trap',
  elemental: 'Element',
  super: 'Super',
  guard: 'Guard',
  dash: 'Dash',
  weather: 'Weather',
  charge: 'Charge',
  cleanse: 'Cleanse',
  run: 'Run',
};
/** The title of an ability box with no name of its own. */
const abilityTitle = (cmd: ActionSlot['cmd']): string => (cmd === Cmd.primary ? 'Attack' : 'Special');

/** The Mote Swarm's own cap; the view's `max` is the planted traps' team cap, and the sim takes the lower of the two. */
const SWARM_CAP = MINION_ROWS[MINION_HERO_ROWS[MOTE_SWARM_OWNER] ?? 0]?.cap;

/** The Trap slot's words (never colour alone): whole seconds left while cooling, else the live count, or "full" at the cap. */
export function trapNote(tick: number, t: { readyTick: number; count: number; max: number }, name = 'Trap'): string {
  if (tick < t.readyTick) return `${name} ${String(ceilSecs(t.readyTick - tick))}s`;
  const max = name === MOTE_SWARM_NAME && SWARM_CAP !== undefined ? Math.min(SWARM_CAP, t.max) : t.max;
  return t.count >= max ? `${name} full` : `${name} ${String(t.count)}/${String(max)}`;
}

/** The elemental slot's words (never colour alone): "<Name> on" while its buff runs, whole seconds left while cooling, else the name. */
export function elementalNote(tick: number, e: { name: string; readyTick: number; activeUntil: number }): string {
  if (tick < e.activeUntil) return `${e.name} on`;
  if (tick < e.readyTick) return `${e.name} ${String(ceilSecs(e.readyTick - tick))}s`;
  return e.name;
}

/** The tooltip for a box: its plain name and a one-line effect (the Guide's own text, so the two never disagree). */
export function slotTip(s: Pick<ActionSlot, 'kind' | 'cmd' | 'element' | 'trapName'> & { sprite?: string; runAway?: boolean }, magic = false): { title: string; text: string } {
  switch (s.kind) {
    case 'ability':
      if (s.sprite === SNAG_SPRITE) return { title: KIND_TITLE.capture, text: COMMON_EFFECT.snag };
      {
        const own = abilityNameOfSprite(s.sprite ?? '');
        if (own !== undefined) {
          const text = s.cmd === Cmd.primary ? HERO_EFFECT.primary : HERO_EFFECT.secondary;
          const def = abilityDefOfSprite(s.sprite ?? '');
          return { title: own, text: def === undefined ? text : describeWithGrab(text, def) };
        }
      }
      return { title: abilityTitle(s.cmd), text: s.cmd === Cmd.primary ? HERO_EFFECT.primary : HERO_EFFECT.secondary };
    case 'capture': return { title: KIND_TITLE.capture, text: COMMON_EFFECT.snag };
    case 'swap': return { title: KIND_TITLE.swap, text: COMMON_EFFECT.tag };
    case 'trap': {
      // The Mote Swarm plants nothing, so the element trap's line would be wrong for it.
      const own = s.trapName === MOTE_SWARM_NAME ? SIGNATURE_TRAP_TEXT[MOTE_SWARM_OWNER]?.effect : undefined;
      return { title: s.trapName ?? trapNameOfElement(s.element), text: own ?? trapTextOfElement(s.element) ?? COMMON_EFFECT.trap };
    }
    case 'elemental': return { title: elementalTitle(s.element ?? 0, magic) || KIND_TITLE.elemental, text: elementalEffect(ELEMENT_BY_KIND[s.element ?? 0] ?? 'void', magic) };
    case 'super': return { title: KIND_TITLE.super, text: COMMON_EFFECT.super };
    case 'guard': return { title: KIND_TITLE.guard, text: COMMON_EFFECT.guard };
    case 'dash': return { title: KIND_TITLE.dash, text: COMMON_EFFECT.dash };
    case 'weather': return { title: KIND_TITLE.weather, text: COMMON_EFFECT.weather };
    case 'charge': return { title: KIND_TITLE.charge, text: COMMON_EFFECT.charge };
    case 'cleanse': return { title: KIND_TITLE.cleanse, text: COMMON_EFFECT.cleanse };
    case 'run': return s.runAway === false ? { title: RUN_TOWARDS_NAME, text: RUN_TOWARDS_DESCRIPTION } : { title: RUN_AWAY_NAME, text: RUN_AWAY_DESCRIPTION };
  }
}

/** A tip sits this far above the box's top, clearing the TAG caption that floats over the swap slot (tag-view CAPTION_LIFT 26 + its height). */
const TIP_LIFT = 44;
/** Where a tooltip `w` x `h` goes for a box: centred above it (clear of the TAG caption), kept inside the 1280-wide screen, below the top edge. Pure, for tests. */
export function tipPlacement(s: Pick<ActionSlot, 'x' | 'y' | 'size'>, w: number, h: number): { x: number; y: number } {
  const x = Math.min(LOGICAL_W - w - 4, Math.max(4, s.x + s.size / 2 - w / 2));
  return { x, y: Math.max(4, s.y - h - TIP_LIFT) };
}

/** How long a held finger waits before a touch tip shows, and how long tips stay hidden after a super starts (its banner owns the screen). */
export const TIP_LONG_PRESS_MS = 450;
export const TIP_SUPER_QUIET_MS = 2800;
/** A tip never stays pinned: it hides this long after it first showed for the current target (a resting mouse or focus is not a request to read it all fight). */
export const TIP_MAX_MS = 3500;

/** Pure: has a tip that began at `since` (ms) run out at `now`? */
export function tipExpired(since: number, now: number): boolean {
  return now - since >= TIP_MAX_MS;
}

/** A plain-word name for a box that has no state words of its own, so every box of the dressed bar carries a readable label. */
export function slotWord(s: Pick<ActionSlot, 'kind' | 'cmd' | 'note'>): string {
  if (s.note !== '') return s.note;
  return s.kind === 'ability' ? abilityTitle(s.cmd) : KIND_TITLE[s.kind];
}
