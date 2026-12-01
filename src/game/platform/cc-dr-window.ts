/**
 * Repeat-stun ward window in sim ticks: a copy of `CC_DR_RESET_TICKS` (src/core/data/arcade.ts; not exported from the
 * core index). Lives here so both src/ui (Help copy) and src/game/hud (tracker) may import it;
 * tests/repo/cc-dr-tracker-drift.test.ts pins it to the sim.
 */
export const CC_DR_RESET_TICKS = 200;
