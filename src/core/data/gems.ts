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
