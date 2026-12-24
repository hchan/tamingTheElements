import { GRAVE_TUSKS_ENABLED, LAVA_CRACK_ENABLED, LAVA_OWNER, LAVA_TEAM_MAX, SHELL_OWNER, SHELL_TEAM_MAX, STONE_SHELL_ENABLED, TRAP_TEAM_MAX, TUSK_OWNER, TUSK_TEAM_MAX } from './arcade';
import { MINION_HERO_ROWS, MINION_ROWS, MINIONS_ENABLED } from './arcade-minions';

const ROWS: readonly (readonly [on: boolean, hero: string, cap: number])[] = [
  [GRAVE_TUSKS_ENABLED, TUSK_OWNER, TUSK_TEAM_MAX],
  [LAVA_CRACK_ENABLED, LAVA_OWNER, LAVA_TEAM_MAX],
  [STONE_SHELL_ENABLED, SHELL_OWNER, SHELL_TEAM_MAX],
  ...Object.entries(MINION_HERO_ROWS).map(([hero, row]) => [MINIONS_ENABLED, hero, Math.min(MINION_ROWS[row]?.cap ?? TRAP_TEAM_MAX, TRAP_TEAM_MAX)] as const),
];

/**
 * Heroes whose Trap is refused below TRAP_TEAM_MAX: owner id -> live team traps (of any kind) at which it is refused. For the HUD and Help
 * only; the sim's own rule is `castTrap` (sim/systems/arcade/trap.ts), and `src/game/app/trap-cap-shown.test.ts` holds the two together.
 */
export const TRAP_HERO_CAPS: Readonly<Record<string, number>> = Object.freeze(Object.fromEntries(ROWS.filter(([on]) => on).map(([, hero, cap]) => [hero, cap] as const)));
