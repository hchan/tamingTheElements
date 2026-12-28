import { RoundPhase } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, ObservationView } from '../agent';
import { AI_EASY, ARCADE_AI_KIT_HEAL_BELOW_PM, ARCADE_AI_LOOKAHEAD, centreDist, soonestShot, type ArcadeAiLevel } from './arcade-ai';
import { ARCADE_AI_FIRST_BUFF_PX, ARCADE_AI_FIRST_EASY_TICKS, ARCADE_AI_FIRST_SHOT_PX } from './arcade-ai-knobs';
import { aimOf, shotLands, slotDef } from './arcade-sharper';
import { ATTACK, slotReady } from './arcade-steer';

const BUSY = Cmd.dash | Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap;

/**
 * First moves (idea computer-uses-every-move-1228, live since SIM_VERSION 189: ARCADE_AI_FIRST_MOVE_ON). The base AI only presses a first move that shoots or
 * strikes, so five heroes hardly ever used theirs. Pressed here, by a free hero with no other attack chosen: a buff or a ring of shots
 * with the foe within ARCADE_AI_FIRST_BUFF_PX, a slowing shot on the foe's line within ARCADE_AI_FIRST_SHOT_PX, a heal under
 * ARCADE_AI_KIT_HEAL_BELOW_PM with no shot on the way. Easy does so only in the first ARCADE_AI_FIRST_EASY_TICKS of every 256 ticks,
 * and its slow fingers (`easyPace`) still apply. No draw, no memory.
 */
export function firstMove(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  const opp = view.opponent;
  if (self === undefined || opp === undefined || (cmd & (BUSY | ATTACK)) !== 0 || a.phase !== RoundPhase.fight) return cmd;
  if (a.selfStun !== 0 || a.superActive || (self.flags & EntityFlag.frozen) !== 0 || !slotReady(view, 0, a.snagSlot)) return cmd;
  if (level === AI_EASY && (view.tick & 255) >= ARCADE_AI_FIRST_EASY_TICKS) return cmd;
  const def = slotDef(a.selfHero, 0);
  if (def === undefined) return cmd;
  const dist = centreDist(self, opp);
  let want = false;
  if (def.kind === 'buff' || def.kind === 'omni') want = dist <= ARCADE_AI_FIRST_BUFF_PX;
  else if (def.kind === 'debuff') want = dist <= ARCADE_AI_FIRST_SHOT_PX && shotLands(def, self, opp, aimOf(self, opp, cmd));
  else if (def.kind === 'heal') want = self.hp * 1000 < ARCADE_AI_KIT_HEAL_BELOW_PM * self.maxHp && soonestShot(self, a.shots, ARCADE_AI_LOOKAHEAD) === undefined;
  return want ? cmd | Cmd.primary : cmd;
}
