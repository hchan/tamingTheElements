/**
 * Repeat-stun ward window in sim ticks: a copy of `CC_DR_RESET_TICKS` (src/core/data/arcade.ts). Never re-export it
 * from the `@core` barrel: that pulls the sim chunk into the menu entry (size:check fails). Lives here so both src/ui (Help copy) and src/game/hud (tracker) may import it;
 * tests/repo/cc-dr-tracker-drift.test.ts pins it to the sim.
 */
export const CC_DR_RESET_TICKS = 200;
