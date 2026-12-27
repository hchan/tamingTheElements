import { RoundPhase } from '../../data/arcade';
import { MINIONS_ENABLED } from '../../data/arcade-minions';
import { TRAP_BOX_PX, TrapKind } from '../../data/arcade-traps';
import { Cmd, type Command } from '../../sim/commands';
import type { ArcadeView, ObservationView } from '../agent';
import { ARCADE_AI_MELEE_PX } from './arcade-ai';
import { ARCADE_AI_STRIKE_MINION_ON } from './arcade-ai-knobs';

const ATTACKS = Cmd.primary | Cmd.secondary | Cmd.super;
const DIRS = Cmd.left | Cmd.right | Cmd.up | Cmd.down;

/**
 * Strike a foe minion (minion-ai-strike-foe-minion-dark-1223; live since SIM_VERSION 184; needs both ARCADE_AI_STRIKE_MINION_ON
 * and MINIONS_ENABLED, else `cmd` comes back untouched). When no attack is already chosen, the fighter is free and a foe-owned ARMED minion (kind 6,
 * `minionHp` set) stands within ARCADE_AI_MELEE_PX (Chebyshev, centres), face it along the longer axis and press primary. The nearest minion
 * wins, ties to the earlier slot. Integer maths, no draw, no memory.
 */
export function minionStrike(
  view: ObservationView, a: ArcadeView, cmd: Command,
  aiOn: boolean = ARCADE_AI_STRIKE_MINION_ON, simOn: boolean = MINIONS_ENABLED,
): Command {
  if (!aiOn || !simOn || a.phase !== RoundPhase.fight || (cmd & ATTACKS) !== 0) return cmd;
  const self = view.self;
  if (self === undefined || a.selfStun !== 0 || (a.selfBlockStun ?? 0) !== 0 || a.freeze !== 0 || a.superActive) return cmd;
  const sx = self.x + self.w / 2;
  const sy = self.y + self.h / 2;
  let best = -1;
  let bdx = 0;
  let bdy = 0;
  for (const t of a.traps) {
    if (t.own || t.kind !== TrapKind.minion || t.minionHp === undefined) continue;
    const dx = t.x + TRAP_BOX_PX / 2 - sx;
    const dy = t.y + TRAP_BOX_PX / 2 - sy;
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    if (d > ARCADE_AI_MELEE_PX || (best !== -1 && d >= best)) continue;
    best = d; bdx = dx; bdy = dy;
  }
  if (best === -1) return cmd;
  const face = Math.abs(bdx) >= Math.abs(bdy) ? (bdx >= 0 ? Cmd.right : Cmd.left) : bdy >= 0 ? Cmd.down : Cmd.up;
  return (cmd & ~DIRS) | face | Cmd.primary;
}
