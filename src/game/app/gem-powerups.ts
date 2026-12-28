import { clamp01 } from '../views/pose-math';
import type { Element } from '@core/index';

/** Element gems, presentation/data model (design: ideas/done/element-gems-design.md). Pure data and helpers. The numeric constants are view copies of src/core/data/gems.ts and must match it (gem-powerups-consts.test.ts checks). */
export const GEMS_ON = true;
/** Gems placed per round (design decision 2). */
export const GEMS_PER_ROUND = 3;
/** Power-up length in ticks at 50 Hz, 12 s (decision 3; estimate). */
export const GEM_BUFF_TICKS = 600;
/** Giant buff: full strength factor and the hurtbox cap, in permille (decision 8; estimate). */
export const GIANT_SCALE_PM = 1700;
export const GIANT_HURTBOX_CAP_PM = 1500;
/** View copies of GEM_DOUBLE_PM, GEM_SKIN_PM and GEM_TAILWIND_PM; the blurbs state them (tests/repo/gem-view-constants.test.ts pins them to core). */
export const DOUBLE_PM = 1700;
export const SKIN_PM = 800;
export const TAILWIND_PM = 1150;

export interface PowerUp { readonly id: string; readonly name: string; readonly blurb: string }

/** Three power-ups per gem element; void has none in v1 (decision 5). */
export const GEM_POWERUPS: Readonly<Partial<Record<Element, readonly [PowerUp, PowerUp, PowerUp]>>> = {
  fire: [
    { id: 'fire-homing', name: 'Homing shot', blurb: 'Your fire shot steers toward the foe.' },
    { id: 'fire-double', name: 'Double missile', blurb: 'Your shot is 70 percent bigger and stronger.' },
    { id: 'fire-giant', name: 'Giant', blurb: 'You hit 70 percent harder and grow up to 50 percent bigger.' },
  ],
  water: [
    { id: 'water-shards', name: 'Splitting shards', blurb: 'Your shot splits into three shards where it ends.' },
    { id: 'water-tidal', name: 'Tidal slow', blurb: "Your hits halve the foe's speed for 2 s." },
    { id: 'water-bubble', name: 'Bubble guard', blurb: 'A bubble absorbs one hit.' },
  ],
  earth: [
    { id: 'earth-boulder', name: 'Rolling boulder', blurb: 'Your shot rolls through the foe.' },
    { id: 'earth-skin', name: 'Stone skin', blurb: 'You take 20 percent less damage.' },
    { id: 'earth-quake', name: 'Quake step', blurb: 'Ending a dash near the foe shakes and staggers it.' },
  ],
  air: [
    { id: 'air-gust', name: 'Pulling gust', blurb: 'Your hits pull the foe toward you.' },
    { id: 'air-tailwind', name: 'Tailwind', blurb: 'You move 15 percent faster.' },
    { id: 'air-slipstream', name: 'Slipstream', blurb: 'Abilities recover 50 percent faster.' },
  ],
};

/** Whether a fighter can pick up gems on a stage: element match, and the element has gems (decision 4). */
export function canPickGem(fighter: Element, stage: Element): boolean {
  return fighter === stage && GEM_POWERUPS[stage] !== undefined;
}

/** Kinds (0..2) not yet in the used-kinds bitmask. */
export function unusedKinds(usedMask: number): number[] {
  return [0, 1, 2].filter((k) => (usedMask & (1 << k)) === 0);
}

/** Pick a power-up kind for a pickup. `rand(n)` returns an integer in [0, n). Returns undefined (fizzle) once all three are used or the element has none. */
export function pickKind(element: Element, usedMask: number, rand: (n: number) => number): number | undefined {
  if (GEM_POWERUPS[element] === undefined) return undefined;
  const left = unusedKinds(usedMask);
  if (left.length === 0) return undefined;
  return left[rand(left.length)];
}

/** Remaining fraction of an active buff, 0..1, for the HUD drain. */
export function buffRemaining(untilTick: number, nowTick: number): number {
  return clamp01((untilTick - nowTick) / GEM_BUFF_TICKS);
}
