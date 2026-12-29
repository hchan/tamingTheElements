/**
 * What players read for an elemental ability's name. Water's elemental is called "Cleanse" in core data (`ELEMENTAL_NAMES`), and the
 * common Cleanse slot (every hero, key =) now owns that word, so the view shows water's as "Tidecall". With the match's `withMagic`
 * flag on the sim casts a Freeze instead (arcade/elemental.ts), so it reads "Freeze". Display only: the sim keeps its own table
 * (pinned by core tests), and every view that prints a name goes through here (action bar, refusal line, announcer, guide).
 */

/** `CLEANSE_COOLDOWN_TICKS` in core data (10 s at 50 Hz; core's own test pins 500, the view test pins this copy). */
export const CLEANSE_COOLDOWN = 500;

/** `FREEZE_TICKS` in core data: how long a Freeze roots (the view test pins this copy). */
export const FREEZE_ROOT_TICKS = 40;

/** Orbs a team holds at most, has at each round start, and the ticks per orb gained (core data/arcade-magic.ts; a repo test pins them). */
export const ORB_CAP = 3;
export const ORB_START = 1;
export const ORB_REGEN_TICKS = 500;

/** `SUPPORT_HEAL_COOLDOWN_TICKS` in core data: the team wait Bench Heal starts (pinned by the same test). */
export const SUPPORT_HEAL_COOLDOWN = 400;

/** How much more damage an assistant takes, in percent (core `ASSIST_DAMAGE_TAKEN_PM`; pinned by the same test). */
export const ASSIST_EXTRA_DAMAGE_PCT = 50;

/** The moves a root takes away, a Snag rope's or a Freeze's (core systems/movement.ts, arcade/dash.ts, charge.ts, run.ts). */
export const ROOT_BLOCKS = 'no walking, Dash, Charge or Run';

/** What a Freeze does (core systems/arcade/spell-freeze.ts): one wording for the tooltip, the Guide card and the Help row. */
export const FREEZE_TEXT = `Roots a nearby foe for ${String(FREEZE_ROOT_TICKS / 50)} s, even through a guard: ${ROOT_BLOCKS}. Nothing is spent if it cannot land.`;

const SHOWN: ReadonlyMap<string, string> = new Map([['Cleanse', 'Tidecall']]);
const SHOWN_MAGIC: ReadonlyMap<string, string> = new Map([['Cleanse', 'Freeze']]);

/** Everything that frees a Snag rope early (arcade/cleanse.ts, weather.ts, trap.ts and SNAG_FIRE_ABILITIES). */
export const SNAG_ENDS = 'Cleanse, the Sun, a Fire Bomb, Fireball, Crimson Fire or Fire Blast';
/** The Snag sentence of the menus (hero panel, World Tour rows, Help, lessons); no imports here, so the menu chunk stays sim-free. */
export const SNAG_WORDS = `Throws a rope that roots the foe for a moment: ${ROOT_BLOCKS}. ${SNAG_ENDS} ends it early.`;

/** `magic`: the match runs `withMagic`. */
export function elementalShown(name: string, magic = false): string {
  return (magic ? SHOWN_MAGIC : SHOWN).get(name) ?? name;
}

/** The action bar with its elemental named for a `withMagic` match; the same object with magic off (or with no elemental). */
export function barForMagic<B extends { readonly elemental?: { readonly name: string } | undefined }>(bar: B, magic: boolean): B {
  const e = bar.elemental;
  return magic && e !== undefined ? { ...bar, elemental: { ...e, name: elementalShown(e.name, true) } } : bar;
}
