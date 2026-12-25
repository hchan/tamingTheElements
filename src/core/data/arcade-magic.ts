/**
 * Arcade magic pool data (design: docs/design/archon-magic.md). One pool per team, integers only. The numbers
 * passed the magic-on vs magic-off balance measurement (2026-12-25, ideas/done/magic-measure-golive-1224.md).
 */

/**
 * The one live switch: it sets the `withMagic` sim flag in every production-like match setup (Arcade launch, dev demo,
 * match runner, AI-played Arcade goldens). `DEFAULT_SIM_FLAGS.withMagic` stays false and does not read it.
 */
export const MAGIC_ENABLED: boolean = true;

/** Pool cap: 3 orbs. */
export const MAGIC_MAX = 3000;
/** One orb. Every spell cost is a whole number of orbs. */
export const MAGIC_ORB = 1000;
/** Gain per unfrozen fight game tick (1 orb per 500 ticks = 10 s). */
export const MAGIC_REGEN = 2;
/** Pool value set for both teams at every round start. */
export const MAGIC_START = 1000;

/** Freeze: root length in ticks. */
export const FREEZE_TICKS = 40;
/** Freeze: max horizontal reach to the foe's controlled hero, px. */
export const FREEZE_RANGE_X = 480;
/** Freeze: max vertical reach, px. */
export const FREEZE_RANGE_Y = 160;
/** Remove: Manhattan reach to the nearest foe trap entry, px. */
export const REMOVE_RANGE = 480;

export enum MagicSpell {
  Cleanse = 0,
  PartnerCleanse = 1,
  Heal = 2,
  Remove = 3,
  Freeze = 4,
  Ember = 5,
  Gale = 6,
  Stoneskin = 7,
}

export interface MagicSpellData {
  /** Magic spent on a cast. */
  readonly cost: number;
  /** Replacement cooldown in ticks while magic is on (0: the team support pool paces it, as today). */
  readonly lockTicks: number;
}

export const MAGIC_SPELLS: Readonly<Record<MagicSpell, MagicSpellData>> = {
  [MagicSpell.Cleanse]: { cost: 1000, lockTicks: 100 },
  [MagicSpell.PartnerCleanse]: { cost: 1000, lockTicks: 0 }, // support pool paces it
  [MagicSpell.Heal]: { cost: 1000, lockTicks: 0 }, // support pool paces it
  [MagicSpell.Remove]: { cost: 1000, lockTicks: 100 },
  [MagicSpell.Freeze]: { cost: 2000, lockTicks: 500 },
  // Cost 1000 (was 2000): at 2000 fiara 2v2 with magic on measured -6.4 pp vs off (2816 games, seeds 5000 and 6000); 1000 gives -0.4.
  [MagicSpell.Ember]: { cost: 1000, lockTicks: 750 },
  // 1750 = the magic-off Gale pace. At 750 the AI recast Gale every ~1000 ticks and drained the shared team magic
  // pool, starving the partner's Stoneskin, Cleanse and bench Heal (cyclonius/pax 2v2 with magic on).
  // Cost 1000 (was 2000): at 2000 air heroes almost stopped casting Gale (small probe: Vortigal 12 casts magic off, 0 on,
  // 4 at 1000). 2v2 with magic on failed the 5.0 pp bar (lavax +6.2, treenoc -5.4, 64 seeds); the link is not yet measured.
  [MagicSpell.Gale]: { cost: 1000, lockTicks: 1750 },
  // pax 2v2 with magic on measured -6.4 pp vs magic off (bar 5.0 pp): 2000 per cast starved the shared pool. Cost 1000 with
  // the 1750-tick magic-off pace keeps its mana draw at the same rate as before.
  [MagicSpell.Stoneskin]: { cost: 1000, lockTicks: 1750 },
};
