/**
 * Element gems, sim data (docs/design/element-gems.md, slice G1). Numbers marked estimate in the design are first values.
 * Arcade only, behind `GEMS_ON`: with it false the gem block is zero-length and no gem code touches state.
 */
export const GEMS_ON = false;
/** Gems per round; taken gems do not respawn in the round (design: Count). */
export const GEMS_PER_ROUND = 3;
/** Power-up kinds per element (the three of docs/design/element-gems.md "Power-ups"). */
export const GEM_KINDS = 3;
/** Pickup box: a gem is a GEM_BOX_PX square centred on its (x, y) point. */
export const GEM_BOX_PX = 40;
/** Placement limits (estimate): clear of each spawn, of a terrain patch and of another gem; kept off the arena edge. */
export const GEM_SPAWN_CLEAR_PX = 160;
export const GEM_SPACING_PX = 96;
export const GEM_EDGE_PX = 48;
/** Redraws of the mirrored pair before the fixed slot table is used. */
export const GEM_REDRAWS = 8;
/** Power-up length in ticks (12 s at 50 Hz). */
export const GEM_BUFF_TICKS = 600;
/**
 * Fixed fallback slots as (x offset from the arena centre line, y offset from the arena top), for the default Arcade
 * playfield: [0] is the left-half gem (its mirror is the right-half gem), [1] the centre-line gem (offset x is 0).
 */
export const GEM_FALLBACK_SLOTS: readonly (readonly [number, number])[] = [
  [-240, 160],
  [0, 330],
];

/** Fire gem effects (slice G2; numbers marked estimate are first values). Power kinds 0..2 are the design's column order. */
export const GemFire = { homing: 0, doubleMissile: 1, giant: 2 } as const;
/** Water gem effects (slice G2). */
export const GemWater = { shards: 0, tidal: 1, bubble: 2 } as const;
/** Homing shot: per tick the cross-axis speed moves this many px/tick toward the foe (sign-step; estimate). */
export const GEM_HOMING_STEP_PX = 0.5;
/** Double missile: the shot's hit size and damage scale (permille). */
export const GEM_DOUBLE_PM = 2000;
/** Giant: damage and knockback scale `scalePm`, and the hurtbox scale, which is capped (design: Size cap). */
export const GEM_GIANT_SCALE_PM = 2000;
export const GEM_GIANT_HURTBOX_CAP_PM = 1500;
/** Splitting shards: count per split, each shard's damage and size (permille of the parent), and ticks it ignores the foe it split off. */
export const GEM_SHARD_COUNT = 3;
export const GEM_SHARD_DAMAGE_PM = 400;
export const GEM_SHARD_SIZE_PM = 500;
export const GEM_SHARD_GRACE_TICKS = 6;
/** Tidal slow: ticks and the share (permille) of the foe's current speed removed (estimate). */
export const GEM_TIDAL_TICKS = 100;
export const GEM_TIDAL_SLOW_PM = 600;

/** Earth gem effects (slice G3; numbers marked estimate are first values). Power kinds 0..2 are the design's column order. */
export const GemEarth = { boulder: 0, skin: 1, quake: 2 } as const;
/** Air gem effects (slice G3). */
export const GemAir = { gust: 0, tailwind: 1, slipstream: 2 } as const;
/** Stone skin: damage taken, permille of the hit (-30 %, estimate). */
export const GEM_SKIN_PM = 700;
/** Quake step: a dash ending shakes foes whose centre is within this many px (estimate) and staggers them for these ticks. */
export const GEM_QUAKE_RADIUS_PX = 140;
export const GEM_QUAKE_STUN_TICKS = 20;
/** Pulling gust: a hit drags the foe this many px toward the caster (estimate). */
export const GEM_GUST_PULL_PX = 80;
/** Tailwind: walk speed, permille (+25 %, estimate). */
export const GEM_TAILWIND_PM = 1250;
/** Slipstream: cooldowns recover 50 % faster, so every this-many-th tick an extra tick is taken off each running cooldown. */
export const GEM_SLIPSTREAM_EVERY = 2;
