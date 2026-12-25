import { Cmd, RUN_AWAY_DESCRIPTION, RUN_AWAY_NAME, RUN_TOWARDS_DESCRIPTION, RUN_TOWARDS_NAME, TRAP_HERO_CAPS, type RenderActionBar } from '@core/index';
import { MAGIC_ORB, MAGIC_SPELLS, MagicSpell, elementalSpell } from '@core/lazy-index';
import { LOGICAL_WIDTH as LOGICAL_W } from '../boot/viewport';
import { COMMON_EFFECT, HERO_EFFECT, elementalEffect, elementalTitle } from '../platform/ability-text';
import { describeWithGrab } from './grab-tip';
import { REAL_TRAP_FLAGS, abilityDefOfSprite, abilityNameOfSprite, signatureTrap, trapNameOfElement, trapShortOfElement, trapTextOfElement, type SignatureTrapFlags } from './kit-names';
import { SNAG_SPRITE, type ActionSlot, type SlotKind } from './action-bar-types';
import { ceilSecs } from './stun-secs';

const ELEMENT_BY_KIND = ['void', 'fire', 'water', 'earth', 'air'] as const;

/** The hero's element as the Trap box wears it: kinds 1..4 only (a void hero's Remove, kind 5, leaves the Trap box plain). */
export function trapElement(kind: number | undefined): number | undefined {
  return kind !== undefined && kind >= 1 && kind <= 4 ? kind : undefined;
}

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

/** The Trap slot's words (never colour alone): whole seconds left while cooling, else the live count, or "full" at the cap. */
export function trapNote(tick: number, t: { readyTick: number; count: number; max: number }, name = 'Trap'): string {
  if (tick < t.readyTick) return `${name} ${String(ceilSecs(t.readyTick - tick))}s`;
  return t.count >= t.max ? `${name} full` : `${name} ${String(t.count)}/${String(t.max)}`;
}

/** What the Trap box and its refusal line read: `hero`'s trap names (full for a line, short for the box) and the team's traps against the cap. */
export function trapStock(t: NonNullable<RenderActionBar['trap']>, hero: string | undefined, element: number | undefined, flags: SignatureTrapFlags = REAL_TRAP_FLAGS): { name: string; short: string; count: number; max: number } {
  const sig = hero === undefined ? undefined : signatureTrap(hero, flags);
  // The view's `max` is the team cap; some heroes' own traps are refused earlier.
  const max = Math.min(TRAP_HERO_CAPS[hero ?? ''] ?? t.max, t.max);
  const el = trapElement(element);
  return { name: sig?.name ?? trapNameOfElement(el), short: sig?.name ?? trapShortOfElement(el), count: t.count, max };
}

/** Why a Trap press does nothing while the team's traps fill the cap (the sim spends nothing and says nothing), else undefined. */
export function trapFullLine(t: { name: string; count: number; max: number }): string | undefined {
  return t.count < t.max ? undefined : `${t.name} full: your team has ${String(t.count)} ${t.count === 1 ? 'trap' : 'traps'} out`;
}

/** The elemental slot's words (never colour alone): "<Name> on" while its buff runs, whole seconds left while cooling, else the name. */
export function elementalNote(tick: number, e: { name: string; readyTick: number; activeUntil: number }): string {
  if (tick < e.activeUntil) return `${e.name} on`;
  if (tick < e.readyTick) return `${e.name} ${String(ceilSecs(e.readyTick - tick))}s`;
  return e.name;
}

/** The price sentence a tip gains in a match with magic, from the sim's spell data. */
function costSentence(spell: MagicSpell): string {
  const orbs = MAGIC_SPELLS[spell].cost / MAGIC_ORB;
  return ` Costs ${String(orbs)} ${orbs === 1 ? 'orb' : 'orbs'} of magic.`;
}

/** The elemental box's tip; `kind` 0 (no element known) names no cost. */
function elementalTip(kind: number, magic: boolean): { title: string; text: string } {
  const cost = magic && kind !== 0 ? costSentence(elementalSpell(kind)) : '';
  return { title: elementalTitle(kind, magic) || KIND_TITLE.elemental, text: elementalEffect(ELEMENT_BY_KIND[kind] ?? 'void', magic) + cost };
}

/** Help's weather text ends by pointing at its weather cards; a fight has none, so the tip stops before that sentence. */
const WEATHER_TIP = COMMON_EFFECT.weather.replace(' See the weather cards below.', '');

/** The tooltip for a box: its plain name and a one-line effect (the Guide's own text, so the two never disagree). */
export function slotTip(s: Pick<ActionSlot, 'kind' | 'cmd' | 'element' | 'trapName' | 'trapText'> & { sprite?: string; runAway?: boolean }, magic = false): { title: string; text: string } {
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
    case 'trap': return { title: s.trapName ?? trapNameOfElement(s.element), text: s.trapText ?? trapTextOfElement(s.element) ?? COMMON_EFFECT.trap };
    case 'elemental': return elementalTip(s.element ?? 0, magic);
    case 'super': return { title: KIND_TITLE.super, text: COMMON_EFFECT.super };
    case 'guard': return { title: KIND_TITLE.guard, text: COMMON_EFFECT.guard };
    case 'dash': return { title: KIND_TITLE.dash, text: COMMON_EFFECT.dash };
    case 'weather': return { title: KIND_TITLE.weather, text: WEATHER_TIP };
    case 'charge': return { title: KIND_TITLE.charge, text: COMMON_EFFECT.charge };
    case 'cleanse': return { title: KIND_TITLE.cleanse, text: magic ? COMMON_EFFECT.cleanse + costSentence(MagicSpell.Cleanse) : COMMON_EFFECT.cleanse };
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
