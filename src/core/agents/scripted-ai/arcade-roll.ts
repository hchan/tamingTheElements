import { ROLL_ENABLED, ROLL_TRIGGER_PX, RoundPhase } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, ObservationView } from '../agent';
import { soonestShot } from './arcade-ai';
import { AI_NORMAL, ARCADE_AI_LOOKAHEAD, ARCADE_AI_ROLL_LANE_PX, ARCADE_AI_ROLL_ON, type ArcadeAiLevel } from './arcade-ai-knobs';

const MOVE = Cmd.up | Cmd.down | Cmd.left | Cmd.right;
const OTHER = Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap | Cmd.run | Cmd.primary | Cmd.secondary;

/**
 * Roll use (roll-ai-dark; DARK twice over: ARCADE_AI_ROLL_ON and the sim's ROLL_ENABLED, both false by default, so nothing changes).
 * Normal and Hard, in the fight, free, with the dash ready and no shot on the way (within ARCADE_AI_LOOKAHEAD ticks): a foe whose
 * box is within ROLL_TRIGGER_PX along x (0 when overlapping) and roughly in lane (ARCADE_AI_ROLL_LANE_PX along y) gets the dash
 * with the step towards the foe, which the sim turns into a roll behind it. A command with an attack, guard, super, charge, trap
 * or run press is left alone. Integer maths, no draw, no memory.
 */
export function roll(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  if (!ARCADE_AI_ROLL_ON || !ROLL_ENABLED || level < AI_NORMAL) return cmd;
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || a.phase !== RoundPhase.fight || a.dashIn !== 0) return cmd;
  if (a.selfStun !== 0 || a.selfRooted !== 0 || a.superActive || a.running === true || (self.flags & EntityFlag.frozen) !== 0) return cmd;
  if ((cmd & OTHER) !== 0) return cmd;
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  if (dx === 0 || Math.abs(dy) > ARCADE_AI_ROLL_LANE_PX) return cmd;
  const gap = Math.abs(dx) - (self.w + opp.w) / 2;
  if (gap > ROLL_TRIGGER_PX) return cmd;
  if (soonestShot(self, a.shots, ARCADE_AI_LOOKAHEAD) !== undefined) return cmd;
  return (cmd & ~MOVE) | Cmd.dash | (dx > 0 ? Cmd.right : Cmd.left);
}
