/**
 * Menu-safe barrel of core: data, rules, save, rng and flags, but none of the sim, agents, replay or net code. The main
 * menu entry chunk (and everything reachable from it) imports core only through this file, so the deterministic sim
 * stays out of the entry chunk and loads lazily (see docs/PERFORMANCE.md). Code that runs a match uses `@core/index`.
 * Same layering rules as `index.ts`; keep the two in step (`menu-index.test.ts` pins that this is a subset).
 */
export * from './version';
export * from './flags';
export * from './rng/sfc32';
export * from './rng/seed';
export * from './rng/streams';
export * from './data/chapters';
export { ASSIST_ENABLED } from './data/arcade-assist';
// Pure data: the Help screen's Magic table reads the live switch, spell costs and Freeze length.
export { FREEZE_TICKS, MAGIC_ENABLED, MAGIC_ORB, MAGIC_SPELLS, MagicSpell } from './data/arcade-magic';
export * from './data/settings';
export * from './rules/objectives';
export * from './rules/damage';
export * from './rules/describe';
export * from './rules/garrison';
export * from './rules/opponents';
export * from './save/migrate';
export * from './save/v1';
export * from './save/v2';
export * from './save/validate';
export * from './data/ids';
export * from './data/elements';
export * from './data/types';
export * from './data/hero-style';
export { SIZE_ONE, sizeOfSlug } from './data/size';
export * from './data/characters';
export * from './data/release';
export * from './data/text-ids';
export * from './rules/new-game';
export { ARCADE_SNAG_SLOT, METER_BAR, METER_BARS, METER_MAX } from './data/arcade';
// Per-hero super specs (pure data; the hero panel reads `drainPm` for its super-drain chip). Same binding as `index.ts`.
export { RACE_SUPERS } from './data/arcade-supers';
export * from './rules/progression';
export * from './rules/results';
export * from './data/abilities-a';
export * from './data/abilities-b';
export * from './data/abilities-c';
export * from './data/abilities-all';
export * from './tester/save-edits';
// Types only (erased at build time, so they do not pull the sim into the menu chunk).
export type { Agent } from './agents/agent';
export type { MatchSetup } from './sim/match';
export type { ReplayFile } from './replay/format';
export type { ArenaCheat, BenchRow, TickCheats } from './tester/cheats';
export { ASH_MAW_ENABLED, BLOAT_SLIME_ENABLED, BRINE_LEECH_ENABLED, CHIME_OWNER, DEVIL_OWNER, DUST_DEVIL_ENABLED, EMBER_FLUTTER_ENABLED, FLUTTER_OWNER, GNARL_OWNER, GNARLROOT_ENABLED, GRAVE_TUSKS_ENABLED, LAVA_CRACK_ENABLED, LAVA_OWNER, LEECH_OWNER, MAW_OWNER, RESONANCE_CHIME_ENABLED, RIME_URCHIN_ENABLED, SHELL_OWNER, SLIME_OWNER, STONE_SHELL_ENABLED, TUSK_OWNER, URCHIN_OWNER } from './data/arcade-traps';
