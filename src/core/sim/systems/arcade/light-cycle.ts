import type { Element } from '../../../data/elements';

/**
 * Light/dark cycle damage (slice B of archon-light-dark-cycle), built DARK: nothing reads it while the flag is false, so
 * damage, goldens and SIM_VERSION stay as they are. Flip the flag only together with a SIM_VERSION bump and a re-record.
 */
export const LIGHT_CYCLE_ENABLED = false;

/** One half cycle (day or night) in game ticks at 50 Hz; same schedule as the view in src/game/fx/light-cycle.ts. */
export const LIGHT_HALF_CYCLE_TICKS = 1500;
/** The favoured element's damage per mille in its phase (estimate, +10%, to be tuned with balance:compare). */
export const LIGHT_FAVOUR_PM = 1100;

export type SimLightPhase = 'day' | 'night';

/** Pure schedule: the match opens at day and flips every LIGHT_HALF_CYCLE_TICKS. Integer maths. */
export function lightPhaseAt(gameTick: number): SimLightPhase {
  const t = gameTick > 0 ? Math.floor(gameTick) : 0;
  return Math.floor(t / LIGHT_HALF_CYCLE_TICKS) % 2 === 0 ? 'day' : 'night';
}

/** Damage per mille for an attacker of `el` at `gameTick`: fire and air by day, water and void by night (estimate); else 1000. */
export function lightDamagePm(gameTick: number, el: Element): number {
  const day = lightPhaseAt(gameTick) === 'day';
  const dayEl = el === 'fire' || el === 'air';
  const nightEl = el === 'water' || el === 'void';
  return (day && dayEl) || (!day && nightEl) ? LIGHT_FAVOUR_PM : 1000;
}

/** `dmg` scaled by the light modifier; `enabled` is a parameter so tests can exercise it while the flag is false. */
export function lightCycleDamage(dmg: number, gameTick: number, el: Element, enabled: boolean = LIGHT_CYCLE_ENABLED): number {
  if (!enabled) return dmg;
  const pm = lightDamagePm(gameTick, el);
  return pm === 1000 ? dmg : (dmg * pm) / 1000;
}
