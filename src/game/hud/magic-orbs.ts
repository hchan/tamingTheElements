/** Pure HUD model for the magic orbs (dormant: nothing imports it yet). */

/** Magic per orb (estimate, tuned at measurement). */
export const MAGIC_PER_ORB = 1000;
/** Number of orbs shown (estimate). */
export const MAGIC_ORB_COUNT = 3;
/** Full magic value, three orbs (estimate). */
export const MAGIC_MAX = MAGIC_PER_ORB * MAGIC_ORB_COUNT;

export interface MagicOrbs {
  /** Whole orbs filled, 0..3. */
  readonly orbs: 0 | 1 | 2 | 3;
  /** Fill of the next orb, 0..1 (0 when full). */
  readonly partial: number;
}

/** Turn a magic value (0..3000, clamped) into filled orbs plus the next orb's fill. */
export function magicOrbs(value: number): MagicOrbs {
  const v = Number.isFinite(value) ? Math.min(MAGIC_MAX, Math.max(0, value)) : 0;
  const orbs = Math.floor(v / MAGIC_PER_ORB) as 0 | 1 | 2 | 3;
  return { orbs, partial: orbs === MAGIC_ORB_COUNT ? 0 : (v - orbs * MAGIC_PER_ORB) / MAGIC_PER_ORB };
}
