import {
  ALL_ABILITIES,
  ABILITY_NAMES,
  ARCADE_SNAG_SLOT,
  CHARACTER_TEXT,
  DEFAULT_SIM_FLAGS,
  TRAP_DESCRIPTIONS,
  TRAP_NAMES,
  FIRE_BLAST_FALLOFF,
  SNAG_NAME,
  describeAbility,
  HERO_STYLE,
  SIZE_ONE,
  getCharacter,
  sizeOfSlug,
} from '@core/menu-index';
import type { AbilityDef, AbilityDefB, CharacterId, HeroStyle } from '@core/menu-index';
import { cap } from '../../game/platform/text';
import { SNAG_WORDS } from '../../game/platform/cleanse-info';
import { DEFAULT_BINDINGS, actionKeyLabel, codeLabel, getBindings, type Bindings } from '../../game/platform/input/bindings';
import { enabledSignatureHeroes, signatureTrapVariants } from './signature-traps';
import { KIND_MARKS, KIND_WORDS } from './hero-abilities';
import { abilityNote } from './ability-words';

/**
 * What the hero select shows about a hero, generated from the character and ability data in `src/core/data` (never typed by hand),
 * so a retuned number or a new ability shows up here with no edit. Pure: no DOM.
 */

/** Element rows of the select, top to bottom. */
export const ELEMENT_ORDER: readonly string[] = ['water', 'air', 'fire', 'earth'];
/** Heroes per element in the released roster (three each), so the grid is three columns wide; see `heroColumns` for 24 heroes. */
export const HERO_COLUMNS = 3;
/** Columns on a phone, whatever the roster size: an element with six heroes wraps to two rows of three. */
export const PHONE_COLUMNS = 3;

/** Most heroes any one element has among `races`: the grid's width on desktop (3 for 12 heroes, 6 for 24). */
export function heroesPerElement(races: readonly CharacterId[]): number {
  const n = new Map<string, number>();
  for (const id of races) n.set(getCharacter(id).element, (n.get(getCharacter(id).element) ?? 0) + 1);
  return Math.max(HERO_COLUMNS, ...n.values());
}

/**
 * Columns the grid really has right now: the CSS grid's resolved track count (it is 3 on a phone and `heroesPerElement` on
 * desktop), or `fallback` where layout is unavailable (jsdom). The cursor's up and down move by this.
 */
export function heroColumns(grid: Element, fallback: number): number {
  const tracks = getComputedStyle(grid).gridTemplateColumns.trim();
  const n = tracks === '' || tracks === 'none' ? 0 : tracks.split(/\s+/).length;
  return n > 0 ? n : fallback;
}

export type { HeroStyle };

/** Player-facing word for a style (shown next to the badge icon, so the style is never colour or icon alone). */
export const STYLE_WORDS: Readonly<Record<HeroStyle, string>> = { melee: 'Melee', ranged: 'Ranged' };

/** Melee or ranged: `HERO_STYLE` (the one source) for a hero that has a row, else from the first ability's kind (a projectile means ranged). */
export function heroStyle(id: CharacterId): HeroStyle {
  const known = HERO_STYLE[id];
  if (known) return known;
  const first = DEFS.get(getCharacter(id).abilities[0] ?? '');
  return first?.kind === 'range' || first?.kind === 'omni' ? 'ranged' : 'melee';
}

/** Races sorted into element rows (stable within a row), the order the grid and its cursor use. */
export function heroesByElement(races: readonly CharacterId[]): CharacterId[] {
  const rank = (id: CharacterId): number => {
    const i = ELEMENT_ORDER.indexOf(getCharacter(id).element);
    return i < 0 ? ELEMENT_ORDER.length : i;
  };
  return races
    .map((id, i) => ({ id, i }))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.i - b.i)
    .map((r) => r.id);
}

/**
 * Keys of the two ability slots on the keyboard. P1 labels come from the default bindings (the second key of each
 * slot: Space, Enter); P2's U and O repeat `P2_BINDINGS` (`src/game/input`) because `src/ui` may not import it.
 * `tests/repo/hero-info-p2-keys.test.ts` pins the copy.
 */
export const SLOT_KEYS: readonly (readonly [p1: string, p2: string])[] = [
  [codeLabel(DEFAULT_BINDINGS.slot1[1] ?? ''), 'U'],
  [codeLabel(DEFAULT_BINDINGS.slot2[1] ?? ''), 'O'],
];
/** The Trap's action-bar key name (3) from the default bindings, as the Guide's `keyOf` leads with; P2's M repeats `P2_BINDINGS.trap` (pinned by the same test). */
export const TRAP_KEY: string = actionKeyLabel(DEFAULT_BINDINGS, 'trap') ?? '';
export const TRAP_KEY_P2 = 'M';

/** Player 1's key for an ability slot in `b`: the second key (Space, Enter by default), else the first. */
function slotKey(b: Bindings, slot: number): string {
  const codes = b[slot === 0 ? 'slot1' : 'slot2'];
  const code = codes[1] ?? codes[0];
  return code === undefined ? 'unbound' : codeLabel(code);
}

/** Player 2's fixed letter key as the player's layout prints it (the constants above give its US name). */
const p2Key = (us: string): string => (us === '' ? '' : codeLabel(`Key${us}`));

const trapKey = (b: Bindings): string => actionKeyLabel(b, 'trap') ?? 'unbound';

const DEFS: ReadonlyMap<string, AbilityDef | AbilityDefB> = new Map(ALL_ABILITIES.map((a) => [a.id as string, a]));

/** Milliseconds as a short word: 0.6 s, 15 s. */
const secsFromMs = (ms: number): string => `${String(Math.round(ms / 100) / 10)} s`;

/**
 * What a move really does, where the raw data differs from a match (size, race and Arcade numbers, hit riders). The lazy
 * `hero-facts.ts` reads these from the sim for every panel a player sees; this module is in the menu chunk and stays sim-free.
 */
export interface AbilityFacts {
  /** Health one hit removes from a foe of the hero's own element. */
  readonly damage?: number;
  readonly cooldownSecs: number;
  /** Says what the move does in place of the line built from the kind and data (Tornado, heals and the like). */
  readonly lead?: string;
  /** Sentences for what a landed hit leaves behind (burn, mending). */
  readonly extra: readonly string[];
}

/** A hero's numbers as a match has them: walk speed and each move's facts. */
export interface HeroFacts {
  readonly speed: number;
  readonly ability: (def: AbilityDef | AbilityDefB) => AbilityFacts;
}

/** A melee move by how far it gets: a lunge carries the hero, a long flat box reaches out, the rest must be up close. */
function meleeWords(x: Partial<AbilityDefB>): string {
  if ((x.lungePx ?? 0) > 0) return 'Lunging strike';
  return (x.w ?? 0) >= 130 && (x.h ?? 0) <= 40 ? 'Long-reach strike' : 'Close strike';
}

/** The line's opening, from the kind and the data: damage, speed change, damage cut, duration and the data's own note. */
function dataLead(def: AbilityDef | AbilityDefB, damage: number | undefined): string {
  const x = def as Partial<AbilityDefB>;
  const d = describeAbility(def, 0);
  const dmg = damage !== undefined && damage > 0 ? String(damage) : undefined;
  const parts: string[] = [];
  switch (def.kind) {
    case 'range':
      parts.push(dmg ? `Shoots for ${dmg} damage` : 'Shoots a projectile');
      break;
    case 'omni':
      parts.push(dmg ? `Fires every way for ${dmg} damage each` : 'Fires every way');
      break;
    case 'melee': {
      const strike = meleeWords(x);
      parts.push(dmg ? `${strike} for ${dmg} damage` : strike);
      break;
    }
    case 'debuff':
      parts.push(dmg ? `Hits for ${dmg} damage` : 'Hits the foe');
      break;
    case 'heal':
      parts.push(`Restores ${String(def.heal ?? 0)} health`);
      break;
    case 'buff':
      parts.push('Powers you up');
      break;
    case 'capture':
      return SNAG_WORDS;
  }
  if (x.speedDelta !== undefined && x.speedDelta !== 0) {
    parts.push(x.speedDelta < 0 ? `foe moves ${String(-x.speedDelta)} slower` : `speed +${String(x.speedDelta)}`);
  }
  if (x.damageDecreasePercentage !== undefined) parts.push(`${String(x.damageDecreasePercentage)}% less damage taken`);
  if (def.durationMs !== undefined) parts.push(`lasts ${secsFromMs(def.durationMs)}`);
  const line = parts.join(', ');
  const note = abilityNote(def.id) ?? d.additional;
  return note !== undefined && note !== '' ? `${line}. ${cap(note)}` : line;
}

/** One plain line saying what an ability does: from `facts` when given (what players see), else from the raw data. */
export function describeAbilityLine(def: AbilityDef | AbilityDefB, facts?: AbilityFacts): string {
  if (def.kind === 'capture') return SNAG_WORDS;
  const lead = facts?.lead ?? dataLead(def, facts ? facts.damage : describeAbility(def, 0).damage);
  const falloff = String(def.id) === 'fire-blast' ? [FIRE_BLAST_FALLOFF] : [];
  const cooldown = facts ? `${String(facts.cooldownSecs)} s` : secsFromMs(def.cooldownMs);
  return [lead.replace(/\.?$/, '.'), ...falloff, ...(facts?.extra ?? []), `Cooldown ${cooldown}.`].join(' ');
}

interface AbilityInfo {
  readonly name: string;
  /** Keyboard key labels for Player 1 and Player 2. */
  readonly key: string;
  readonly keyP2: string;
  readonly kind: string;
  readonly mark: string;
  /** Sprite name under `assets/img/fx/` for the icon (the mark shows when it is missing); absent for Snag. */
  readonly sprite?: string;
  readonly description: string;
}

/** The Trap slot row of the hero panel: key 3, the element's trap (a hero's live signature trap when it has one, else the element's). */
interface TrapInfo {
  readonly name: string;
  readonly key: string;
  readonly keyP2: string;
  readonly description: string;
}

/** `TrapKind` each element plants (fire bomb 1, puddle 2, spike 3, gust 4; the moth is 5). */
const ELEMENT_TRAP_KIND: Readonly<Record<string, number>> = { fire: 1, water: 2, earth: 3, air: 4 };

/** The element's trap for the hero panel, or undefined for an element without one. Fire plants the Ember Moth when summons are on. */
export function elementTrapInfo(element: string, summons: boolean = DEFAULT_SIM_FLAGS.withSummons, b: Bindings = getBindings()): TrapInfo | undefined {
  const base = ELEMENT_TRAP_KIND[element];
  if (base === undefined) return undefined;
  const kind = summons && element === 'fire' ? 5 : base;
  return { name: TRAP_NAMES[kind] ?? '', key: trapKey(b), keyP2: p2Key(TRAP_KEY_P2), description: TRAP_DESCRIPTIONS[kind] ?? '' };
}

interface HeroProfile {
  readonly id: CharacterId;
  readonly name: string;
  readonly element: string;
  readonly alignment: string;
  readonly style: HeroStyle;
  readonly blurb: string;
  /** Sprite name under `assets/img/map/` (the portrait's source). */
  readonly sprite: string;
  readonly stats: readonly (readonly [label: string, value: string])[];
  readonly abilities: readonly AbilityInfo[];
  /** The Trap (key 3): the hero's live signature trap, else the element's; separate from `abilities` so Help and the hero lesson are unchanged. */
  readonly trap?: TrapInfo;
}

/** The first sentence of the lore text, trimmed for the panel. */
function firstSentence(text: string): string {
  const m = /^.*?[.!?](?=\s|$)/.exec(text.trim());
  return (m ? m[0] : text).replace(/\s+/g, ' ').trim();
}

/** Body size as a multiplier word (`1x`, `1.5x`, `0.7x`); bigger heroes have more life and hit harder but walk slower. */
export function sizeWord(size: number): string {
  return `${String(size / SIZE_ONE)}x`;
}

/**
 * Relative Life word ("high", "average", "low") for `life` against the Life values of the visible roster: the lower and upper
 * terciles of the sorted values are the cut points. Equal values (or a roster under three) read "average".
 */
export function lifeSpreadHint(life: number, rosterLives: readonly number[]): 'high' | 'average' | 'low' {
  if (rosterLives.length < 3) return 'average';
  const sorted = [...rosterLives].sort((a, b) => a - b);
  const lo = sorted[Math.floor(sorted.length / 3)] ?? life;
  const hi = sorted[Math.floor((sorted.length * 2) / 3)] ?? life;
  if (lo === hi) return 'average';
  if (life >= hi) return 'high';
  if (life < lo) return 'low';
  return 'average';
}

/** `facts` (from `heroFacts`) gives the speed and move lines a match really has; without it they are the raw data. */
export function heroProfile(id: CharacterId, life?: number, facts?: HeroFacts, b: Bindings = getBindings()): HeroProfile {
  const ch = getCharacter(id);
  const snag = ARCADE_SNAG_SLOT[id];
  const abilities: AbilityInfo[] = [];
  ch.abilities.forEach((aid, i) => {
    const def = DEFS.get(aid);
    if (!def) return;
    const keys = SLOT_KEYS[i] ?? ['', ''];
    const isSnag = i === snag;
    abilities.push({
      name: isSnag ? SNAG_NAME : (ABILITY_NAMES.get(aid) ?? (aid)),
      key: i < SLOT_KEYS.length ? slotKey(b, i) : keys[0],
      keyP2: p2Key(keys[1]),
      kind: isSnag ? KIND_WORDS.capture : KIND_WORDS[def.kind],
      mark: isSnag ? KIND_MARKS.capture : KIND_MARKS[def.kind],
      ...(isSnag ? {} : { sprite: def.sprite }),
      description: isSnag ? SNAG_WORDS : describeAbilityLine(def, facts?.ability(def)),
    });
  });
  const sig = enabledSignatureHeroes().includes(id) ? signatureTrapVariants([id])[0] : undefined;
  const trap: TrapInfo | undefined = sig ? { name: sig.name, key: trapKey(b), keyP2: p2Key(TRAP_KEY_P2), description: sig.effect } : elementTrapInfo(ch.element, undefined, b);
  return {
    id,
    name: CHARACTER_TEXT.get(id)?.name ?? (id),
    element: ch.element,
    alignment: ch.alignment,
    style: heroStyle(id),
    blurb: firstSentence(CHARACTER_TEXT.get(id)?.description ?? ''),
    sprite: ch.sprite,
    stats: [
      ['Life', String(life ?? ch.maxHealth)],
      ['Speed', String(facts?.speed ?? ch.speed)],
      ['Size', sizeWord(sizeOfSlug(id))],
      ['Alignment', ch.alignment],
    ],
    abilities,
    ...(trap ? { trap } : {}),
  };
}
