/**
 * View-side mirror of the two signature-trap sim flags that `@core/index` does not export yet (STONE_SHELL_ENABLED / SHELL_OWNER and
 * GNARLROOT_ENABLED / GNARL_OWNER in src/core/data/arcade-traps.ts). One constant per hero drives the trap painter, the action-bar
 * label, the Help/Guide owner list and the announcer name. Off, so nothing visible changes; a test pins the mirror to core.
 * Leaf module (platform) so src/ui and src/game can both import it.
 */
export const STONE_HUSK_VIEW_ENABLED = false;
export const GNARLROOT_VIEW_ENABLED = false;
export const HUSK_OWNER = 'rokcore';
export const GNARL_VIEW_OWNER = 'treenoc';
