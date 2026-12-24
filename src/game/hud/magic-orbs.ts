/** Pure HUD model for the magic orbs (drawn by magic-orbs-view.ts; the action bar reads the costs). */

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

/** Orbs the common Cleanse costs (mirrors `MAGIC_SPELLS[Cleanse]`; a test pins it). */
export const CLEANSE_ORBS = 1;

/** Orbs an elemental press costs for a weather kind: void (Remove), fire (Ember) and Stoneskin (kinds 0, 1 and 3) 1, water (Freeze) and air (Gale) 2 (mirrors `elementalSpell`; a test pins it). */
export function elementalOrbs(kind: number): number {
  return kind === 2 || kind === 4 ? 2 : 1;
}

/** True once either team's magic has been above 0: with the flag off both stay 0 for the whole match, so nothing is drawn or dimmed. */
export function magicSeen(seen: boolean, magic: readonly [number, number] | undefined): boolean {
  return seen || (magic !== undefined && (magic[0] > 0 || magic[1] > 0));
}

/** "Needs N orbs" when `value` magic cannot pay `orbs` orbs, else undefined. */
export function needsOrbsNote(orbs: number, value: number): string | undefined {
  return value >= orbs * MAGIC_PER_ORB ? undefined : `Needs ${String(orbs)} ${orbs === 1 ? 'orb' : 'orbs'}`;
}
