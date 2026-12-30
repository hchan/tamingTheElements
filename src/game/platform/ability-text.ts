import { SIGNATURE_TRAP_TEXT, TICK_MS, TRAP_HERO_CAPS, TRAP_TEAM_MAX, type Element } from '@core/index';
import {
  BLOCK_STUN_TICKS,
  DASH_INVULN_FROM,
  DASH_INVULN_TO,
  ELEMENTAL_ARMOR_PM,
  ELEMENTAL_DAMAGE_PM,
  ELEMENTAL_NAMES,
  ELEMENTAL_SPEED_PM,
  ELEMENTAL_TICKS,
  GUARD_CHIP_PM,
  PARRY_TICKS,
  SNAG_ROOT_TICKS,
} from '@core/lazy-index';
import { CLEANSE_COOLDOWN, FREEZE_TEXT, ROOT_BLOCKS, SNAG_ENDS, elementalShown } from './cleanse-info';

/**
 * One-line effect text for every action-bar ability, the single source for the Guide cards and the in-fight tooltips
 * (numbers come from the core data tables, so the two can never disagree).
 */

/** Sim ticks per second (50 Hz). */
const TPS = 1000 / TICK_MS;

export const secs = (ticks: number): string => `${String(Math.round((ticks / TPS) * 10) / 10)} s`;

/** The signature traps the sim allows only with no other trap of the team out, by name. */
const ONE_ONLY = Object.keys(TRAP_HERO_CAPS).flatMap((hero) => SIGNATURE_TRAP_TEXT[hero]?.name ?? []);
const ONE_ONLY_LINE = ONE_ONLY.length === 0 ? '' : ` ${new Intl.ListFormat('en-GB').format(ONE_ONLY)} can only be used when none is out.`;

export const COMMON_EFFECT = {
  dash: `Burst of speed the way you hold, or else along your aim. Safe from hits on ticks ${String(DASH_INVULN_FROM)} to ${String(DASH_INVULN_TO)}: dodge a shot for meter. Pressing a direction twice quickly dashes too.`,
  guard: `Blocks hits but ${String(GUARD_CHIP_PM / 10)}% still chips through and drains your guard. Press just before a hit (${String(PARRY_TICKS)} ticks) to parry; block-stun ${String(BLOCK_STUN_TICKS)} ticks. A fresh press also cancels your own unlanded swing or new shot.`,
  charge: 'Melee heroes only. Rush at the foe and stun them on touch. Not invulnerable: a foe who sees it coming can hit you.',
  super: 'Spends a bar of hyper meter; pressing both attacks together casts it too. Each hero has their own: a beam, a whirl around them, quake rings or a tidal wave. Meter fills as you deal and take damage. Late in a round, hold it with a full meter to hit every enemy, once a round.',
  trap: `Use your hero's trap. Most are set just ahead and wait for a foe; some move, or follow you. A team can have up to ${String(TRAP_TEAM_MAX)} out at once.${ONE_ONLY_LINE}`,
  cleanse: `Ends your own roots, slows, burn, venom, bleed and shock. With a partner, hold Down to cleanse them instead; Cleanse then waits ${secs(CLEANSE_COOLDOWN)}.`,
  weather: 'Needs a full weather charge. Calls the weather of your element for the whole stage. See the weather cards below.',
  tag: 'Swap in a team-mate, who uses their first move as they arrive, free. Benched heroes slowly heal.',
  snag: `Some heroes throw a rope that roots a foe for about ${secs(SNAG_ROOT_TICKS)} (less on big heroes, more on small ones): ${ROOT_BLOCKS}. A guarding foe wastes it. ${SNAG_ENDS} ends it early.`,
} as const;

/** What the hero's own two attack boxes do (the exact moves differ per hero; the Guide lists them). */
export const HERO_EFFECT = {
  primary: 'Your hero\'s main attack. Your hero turns to face the foe; hold a diagonal to aim by hand.',
  secondary: 'Your hero\'s second attack, with its own cooldown. The shape differs per hero.',
} as const;

/** A void hero's element with `withMagic` is the sim's Remove (systems/arcade/elemental.ts). */
const REMOVE_TEXT = 'Destroys the nearest enemy trap in reach. Nothing is spent if there is none.';

const pmPercent = (pm: number): string => `${String(Math.abs(Math.round((pm - 1000) / 10)))}%`;

/** `magic`: the match runs `withMagic`, where water's elemental is the sim's Freeze (arcade/spell-freeze.ts). */
export function elementalEffect(e: Element, magic = false): string {
  const t = secs(ELEMENTAL_TICKS);
  if (magic && e === 'void') return REMOVE_TEXT;
  switch (e) {
    case 'fire':
      return `${pmPercent(ELEMENTAL_DAMAGE_PM)} more damage dealt for ${t}.`;
    case 'earth':
      return `${pmPercent(ELEMENTAL_ARMOR_PM)} less damage taken for ${t}.`;
    case 'air':
      return `${pmPercent(ELEMENTAL_SPEED_PM)} faster walking for ${t}.`;
    default:
      return magic && e === 'water' ? FREEZE_TEXT : 'Instantly ends your roots and slows.';
  }
}


/** Player-facing name of the elemental ability per element kind (1 fire, 2 water, 3 earth, 4 air), from the core table. */
export function elementalTitle(kind: number, magic = false): string {
  // Kind 5 is void: the table has no name for it, the sim casts Remove with magic.
  return magic && kind === 5 ? 'Remove' : elementalShown(ELEMENTAL_NAMES[kind] ?? 'Element', magic);
}
