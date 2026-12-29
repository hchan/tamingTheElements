import { ASSIST_AI_RANGE_PX, type AssistKind } from '../../data/arcade-assist';
import { RoundPhase } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import type { ArcadeView, FighterView, ObservationView } from '../agent';
import { centreDist, soonestShot } from './arcade-ai';
import { AI_NORMAL, ARCADE_AI_LOOKAHEAD, type ArcadeAiLevel } from './arcade-ai-knobs';
import { aimOf } from './arcade-sharper';

/**
 * Assist call (assist-s12-ai-rules-1223, FUN-DESIGN 2.31b; live since SIM_VERSION 183). Own knob, kept here so
 * arcade-ai-knobs.ts stays untouched. The sim side is gated by the flag yAssist, not by ASSIST_ENABLED (assistStep passes `enabled`).
 */
export const ARCADE_AI_ASSIST_ON: boolean = true;

/** The bench partner needs at least this many permille of hp before the AI calls it. A tuning ESTIMATE, not measured. */
export const ARCADE_AI_ASSIST_PARTNER_MIN_PM = 400;

/** Inside this centre distance the foe is "up close" (pressure fits); beyond it, at range (projectile, trap). ESTIMATE. */
export const ASSIST_AI_CLOSE_PX = 200;
/** The foe counts as airborne when its feet are at least this many px above the caller's feet (antiAir fits). ESTIMATE. */
export const ASSIST_AI_AIR_DY_PX = 120;
/** The caller counts as low (heal fits) under this many permille of its max hp. ESTIMATE. */
export const ASSIST_AI_LOW_PM = 500;

/** Bits a call never rides with: a super, a guard or a tag. */
const BLOCKED = Cmd.super | Cmd.guard | Cmd.swap1 | Cmd.swap2;

/**
 * Whether the called variant's kind fits now (assist-s12b-kind-trigger-1223). antiAir: foe airborne and in range; heal: caller under
 * ASSIST_AI_LOW_PM (any distance); projectile and trap: foe at range (ASSIST_AI_CLOSE_PX to ASSIST_AI_RANGE_PX); pressure: foe
 * within ASSIST_AI_CLOSE_PX. No kind in the view: the generic S12 rule (foe within ASSIST_AI_RANGE_PX). Integer maths.
 */
function kindFits(kind: AssistKind | undefined, self: FighterView, opp: FighterView): boolean {
  const d = centreDist(self, opp);
  if (kind === 'heal') return self.hp * 1000 < self.maxHp * ASSIST_AI_LOW_PM;
  if (d > ASSIST_AI_RANGE_PX) return false;
  switch (kind) {
    case 'antiAir': return opp.y + opp.h <= self.y + self.h - ASSIST_AI_AIR_DY_PX;
    case 'pressure': return d < ASSIST_AI_CLOSE_PX;
    case 'projectile':
    case 'trap': return d >= ASSIST_AI_CLOSE_PX;
    default: return true;
  }
}

/**
 * Normal and Hard press Assist in the fight when the team's call is ready (none pending), the fighter is free (no stun, block-stun,
 * freeze or super), the bench partner has `ARCADE_AI_ASSIST_PARTNER_MIN_PM` or more (-1 in 1v1: never), the foe is within
 * ASSIST_AI_RANGE_PX (and the called kind fits, `kindFits`), no shot is due within ARCADE_AI_LOOKAHEAD ticks and the command has no super, guard or tag. The press needs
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
  if (!kindFits(a.assist.kind, self, opp)) return cmd;
  // The assistant copies the caller's aim (set by last tick's command), so a held diagonal beside the foe would send its cast there.
  if (a.assist.kind !== 'heal' && aimOf(self, opp, a.prevCmd) !== aimOf(self, opp, 0)) return cmd;
  if (soonestShot(self, a.shots, ARCADE_AI_LOOKAHEAD) !== undefined) return cmd;
  return cmd | Cmd.assist;
}
