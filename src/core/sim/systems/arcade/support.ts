import { isArcade, now } from '../../clock';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, type SimState } from '../../state';
import { partnerId } from '../swap';
import type { SimWorld } from '../../world';

/** Result of `startSupport`: `ok` stamped the pool; `noPartner` and `cooldown` refused it and left the pool untouched. */
export const SupportResult = { ok: 0, noPartner: 1, cooldown: 2 } as const;

const idx = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.supportReadyAt;

/** Game tick the team's shared support pool is ready again (0 = ready; Arcade only). */
export function supportReadyAt(s: SimState, team: number): number {
  return s.arcade[idx(team)] ?? 0;
}

/**
 * Starts a support ability for `team`: refused (with nothing spent, so the cooldown is refunded) when there is no
 * living bench partner (1v1, or a downed partner) or the pool is still cooling; otherwise the pool is stamped for
 * `cooldownTicks` and the partner id is returned through `partnerId`. No ability uses it yet (support slice A).
 */
export function startSupport(world: SimWorld, team: number, cooldownTicks: number): number {
  const s = world.state;
  if (!isArcade(s)) return SupportResult.noPartner;
  if (partnerId(world, team) < 0) return SupportResult.noPartner;
  if (now(s) < supportReadyAt(s, team)) return SupportResult.cooldown;
  s.arcade[idx(team)] = now(s) + cooldownTicks;
  return SupportResult.ok;
}
