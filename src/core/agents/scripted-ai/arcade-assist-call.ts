import { ASSIST_AI_RANGE_PX } from '../../data/arcade-assist';
import { RoundPhase } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import type { ArcadeView, ObservationView } from '../agent';
import { centreDist, soonestShot } from './arcade-ai';
import { AI_NORMAL, ARCADE_AI_LOOKAHEAD, type ArcadeAiLevel } from './arcade-ai-knobs';

/**
 * Assist call (assist-s12-ai-rules-1223, FUN-DESIGN 2.31b; DARK: the knob is false, so nothing changes). Own knob, kept here so
 * arcade-ai-knobs.ts stays untouched. The sim side is gated by the flag yAssist, not by ASSIST_ENABLED (assistStep passes `enabled`).
 */
export const ARCADE_AI_ASSIST_ON: boolean = false;

/** The bench partner needs at least this many permille of hp before the AI calls it. A tuning ESTIMATE, not measured. */
export const ARCADE_AI_ASSIST_PARTNER_MIN_PM = 400;

/** Bits a call never rides with: a super, a guard or a tag. */
const BLOCKED = Cmd.super | Cmd.guard | Cmd.swap1 | Cmd.swap2;

/**
 * Normal and Hard press Assist in the fight when the team's call is ready (none pending), the fighter is free (no stun, block-stun,
 * freeze or super), the bench partner has `ARCADE_AI_ASSIST_PARTNER_MIN_PM` or more (-1 in 1v1: never), the foe is within
 * ASSIST_AI_RANGE_PX, no shot is due within ARCADE_AI_LOOKAHEAD ticks and the command has no super, guard or tag. The press needs
 * a rising edge, so it is skipped while Assist was held last tick. Easy never. Integer maths, no draw, no memory.
 */
export function assistCall(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView, cmd: Command, aiOn: boolean = ARCADE_AI_ASSIST_ON): Command {
  if (!aiOn || level < AI_NORMAL || a.assist === undefined) return cmd;
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || a.phase !== RoundPhase.fight) return cmd;
  if (!a.assist.canCall || a.assist.own.pressPending || (a.prevCmd & Cmd.assist) !== 0) return cmd;
  if (a.selfStun !== 0 || (a.selfBlockStun ?? 0) !== 0 || a.freeze !== 0 || a.superActive) return cmd;
  if (a.partnerPm < ARCADE_AI_ASSIST_PARTNER_MIN_PM || (cmd & BLOCKED) !== 0) return cmd;
  if (centreDist(self, opp) > ASSIST_AI_RANGE_PX) return cmd;
  if (soonestShot(self, a.shots, ARCADE_AI_LOOKAHEAD) !== undefined) return cmd;
  return cmd | Cmd.assist;
}
