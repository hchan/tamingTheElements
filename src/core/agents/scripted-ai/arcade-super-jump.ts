import { RoundPhase, SUPER_JUMP_ENABLED } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, ObservationView } from '../agent';
import { soonestShot } from './arcade-ai';
import { ARCADE_AI_LOOKAHEAD, ARCADE_AI_SUPER_JUMP_LANE_PX, ARCADE_AI_SUPER_JUMP_MAX_PX, ARCADE_AI_SUPER_JUMP_MIN_LEVEL, ARCADE_AI_SUPER_JUMP_MIN_PX, ARCADE_AI_SUPER_JUMP_CHANCE_PM, ARCADE_AI_SUPER_JUMP_ON, ARCADE_AI_SUPER_JUMP_PERIOD_TICKS, ARCADE_AI_SUPER_JUMP_WINDOW_TICKS, type ArcadeAiLevel } from './arcade-ai-knobs';


const MOVE = Cmd.up | Cmd.down | Cmd.left | Cmd.right;
const OTHER = Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap | Cmd.run | Cmd.primary | Cmd.secondary;

/**
 * Super jump use (mvc-super-jump-ai-slice; DARK twice over: ARCADE_AI_SUPER_JUMP_ON and the sim's SUPER_JUMP_ENABLED, both false by
 * default, so nothing changes). Gentler trigger (super-jump-ai-gentler-dark): Hard only, tick window, lane 60. In the fight, free, with the dash ready and no shot on the way (within
 * ARCADE_AI_LOOKAHEAD ticks): a foe farther than a plain dash reaches (ARCADE_AI_SUPER_JUMP_MIN_PX, centre to centre along x) and
 * within the leap's 1.8x reach (ARCADE_AI_SUPER_JUMP_MAX_PX), roughly in lane (ARCADE_AI_SUPER_JUMP_LANE_PX along y), gets the dash
 * with Cmd.up and Cmd.down both held plus the step towards the foe. A command with an attack, guard, super, charge, trap or run
 * press is left alone. Integer maths, no memory; one seeded draw only when ARCADE_AI_SUPER_JUMP_CHANCE_PM is below 1000.
 */
export function superJump(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView, cmd: Command, draw?: (n: number) => number): Command {
  if (!ARCADE_AI_SUPER_JUMP_ON || !SUPER_JUMP_ENABLED || level < ARCADE_AI_SUPER_JUMP_MIN_LEVEL) return cmd;
  if (view.tick % ARCADE_AI_SUPER_JUMP_PERIOD_TICKS >= ARCADE_AI_SUPER_JUMP_WINDOW_TICKS) return cmd;
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || a.phase !== RoundPhase.fight || a.dashIn !== 0) return cmd;
  if (a.selfStun !== 0 || a.selfRooted !== 0 || a.superActive || a.running === true || (self.flags & EntityFlag.frozen) !== 0) return cmd;
  if ((cmd & OTHER) !== 0) return cmd;
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  const gap = Math.abs(dx);
  if (gap < ARCADE_AI_SUPER_JUMP_MIN_PX || gap > ARCADE_AI_SUPER_JUMP_MAX_PX || Math.abs(dy) > ARCADE_AI_SUPER_JUMP_LANE_PX) return cmd;
  if (soonestShot(self, a.shots, ARCADE_AI_LOOKAHEAD) !== undefined) return cmd;
  // Seeded fire chance (super-jump-global-ai-trigger-1223): one draw from the AI stream, only once every other gate passed, so a
  // chance of 1000 (always) draws nothing and the stream is untouched.
  if (draw !== undefined && ARCADE_AI_SUPER_JUMP_CHANCE_PM < 1000 && draw(1000) >= ARCADE_AI_SUPER_JUMP_CHANCE_PM) return cmd;
  return (cmd & ~MOVE) | Cmd.dash | Cmd.up | Cmd.down | (dx > 0 ? Cmd.right : Cmd.left);
}
