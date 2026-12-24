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

/** What a Freeze does (core systems/arcade/spell-freeze.ts): one wording for the tooltip, the Guide card and the Help row. */
export const FREEZE_TEXT = `Roots a nearby foe for ${String(FREEZE_ROOT_TICKS / 50)} s, even through a guard: no walking, Dash, Charge or Run. Nothing is spent if it cannot land.`;

const SHOWN: ReadonlyMap<string, string> = new Map([['Cleanse', 'Tidecall']]);
const SHOWN_MAGIC: ReadonlyMap<string, string> = new Map([['Cleanse', 'Freeze']]);

/** `magic`: the match runs `withMagic`. */
export function elementalShown(name: string, magic = false): string {
  return (magic ? SHOWN_MAGIC : SHOWN).get(name) ?? name;
}

/** The action bar with its elemental named for a `withMagic` match; the same object with magic off (or with no elemental). */
export function barForMagic<B extends { readonly elemental?: { readonly name: string } | undefined }>(bar: B, magic: boolean): B {
  const e = bar.elemental;
  return magic && e !== undefined ? { ...bar, elemental: { ...e, name: elementalShown(e.name, true) } } : bar;
}
