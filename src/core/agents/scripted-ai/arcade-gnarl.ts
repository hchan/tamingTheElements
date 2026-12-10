import { Cmd, type Command } from '../../sim/commands';
import { TrapKind } from '../../data/arcade';
import { GNARLROOT_ENABLED, GNARL_OWNER, GNARL_REACH_PX, TRAP_BOX_PX } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Dark (AI usage rule for Gnarlroot, signature-slot3-treenoc): Treenoc's AI kites the foe back toward its own sapling. */
export const ARCADE_AI_GNARL_ON = false;

/** Treenoc steps back toward its sapling when it stands farther than this from it: half the whip square (GNARL_REACH_PX / 2 = 70 px). Estimate. */
export const ARCADE_AI_GNARL_HOME_PX = GNARL_REACH_PX / 2;

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/**
 * Move bits (Cmd.left/right/up/down, or 0) that take Treenoc (`selfHero === GNARL_OWNER`) back toward its own live, armed sapling: both flags on,
 * the sapling's `armIn` is 0, `self` is more than ARCADE_AI_GNARL_HOME_PX from its centre and `opp` is outside the GNARL_REACH_PX square around it
 * (a foe already in reach needs no kite). The retreat pulls the foe into the whip square. The flags default to the constants (test seam).
 */
export function gnarlKiteDir(
  selfHero: string | undefined, self: Box, opp: Box, traps: readonly TrapView[],
  gnarlFlag: boolean = GNARLROOT_ENABLED, aiFlag: boolean = ARCADE_AI_GNARL_ON,
): Command {
  if (!gnarlFlag || !aiFlag || selfHero !== GNARL_OWNER) return 0;
  const t = traps.find((r) => r.own && r.kind === TrapKind.spike && r.armIn === 0 && r.left > 0);
  if (t === undefined) return 0;
  const cx = t.x + TRAP_BOX_PX / 2;
  const cy = t.y + TRAP_BOX_PX / 2;
  const reach = GNARL_REACH_PX / 2;
  if (Math.abs(opp.x + opp.w / 2 - cx) < reach + opp.w / 2 && Math.abs(opp.y + opp.h / 2 - cy) < reach + opp.h / 2) return 0;
  const dx = cx - (self.x + self.w / 2);
  const dy = cy - (self.y + self.h / 2);
  const home = ARCADE_AI_GNARL_HOME_PX;
  return (Math.abs(dx) > home ? (dx > 0 ? Cmd.right : Cmd.left) : 0) | (Math.abs(dy) > home ? (dy > 0 ? Cmd.down : Cmd.up) : 0);
}
