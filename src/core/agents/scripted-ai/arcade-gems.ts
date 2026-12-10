import { RoundPhase } from '../../data/arcade';
import { Cmd, type Command } from '../../sim/commands';
import { EntityFlag } from '../../sim/state';
import type { ArcadeView, FighterView, GemView, ObservationView } from '../agent';
import { AI_NORMAL, type ArcadeAiLevel } from './arcade-ai';
import { MOVE } from './arcade-steer';

/**
 * Gem walk (element gems slice G5, docs/design/element-gems.md "AI"; Normal and Hard; no draw, no memory). A free hero in the fight
 * whose view lists gems (`ArcadeView.gems`: matching element, a power kind left) walks to the nearest one, unless a threat is in
 * reach or the gem is behind the foe. Absent `gems` (gems off) returns `cmd` untouched, so a gems-off match is unchanged.
 */

/** A foe whose centre is this close (px), or a shot this close, is a threat in reach (estimate). */
export const GEM_AI_THREAT_PX = 260;
/** Within this many px (per axis) of the gem centre the hero has arrived and stops steering (the pickup box is 40 px). */
export const GEM_AI_ARRIVE_PX = 12;

const cx = (f: { x: number; w: number }): number => f.x + f.w / 2;
const cy = (f: { y: number; h: number }): number => f.y + f.h / 2;

/** True when the foe stands between `self` and the gem along x, so walking there means walking past it. */
export function gemBehindFoe(self: FighterView, opp: FighterView, gem: GemView): boolean {
  const toFoe = cx(opp) - cx(self);
  const foeToGem = gem.x - cx(opp);
  return toFoe !== 0 && foeToGem !== 0 && toFoe > 0 === foeToGem > 0;
}

/** True when something can hurt the hero soon: a live foe in reach, a foe shot in reach, a stage hazard warning or live. */
export function gemThreat(self: FighterView, opp: FighterView, a: ArcadeView): boolean {
  const near = (x: number, y: number): boolean => Math.abs(x - cx(self)) <= GEM_AI_THREAT_PX && Math.abs(y - cy(self)) <= GEM_AI_THREAT_PX;
  if (a.oppStun === 0 && a.oppRooted === 0 && near(cx(opp), cy(opp))) return true;
  if (a.shots.some((s) => near(s.x + s.w / 2, s.y + s.h / 2))) return true;
  return a.hazard !== undefined;
}

export function gemWalk(level: ArcadeAiLevel, view: ObservationView, a: ArcadeView, cmd: Command): Command {
  const self = view.self;
  const opp = view.opponent;
  if (a.gems === undefined || a.gems.length === 0 || self === undefined || opp === undefined || level < AI_NORMAL) return cmd;
  if (a.phase !== RoundPhase.fight || a.selfStun !== 0 || a.superActive || a.selfRooted !== 0 || (self.flags & EntityFlag.frozen) !== 0) return cmd;
  if ((cmd & (Cmd.dash | Cmd.guard | Cmd.super | Cmd.charge | Cmd.trap | Cmd.run)) !== 0) return cmd;
  if (gemThreat(self, opp, a)) return cmd;
  let best: GemView | undefined;
  let bestD = Infinity;
  for (const g of a.gems) {
    if (gemBehindFoe(self, opp, g)) continue;
    const d = Math.abs(g.x - cx(self)) + Math.abs(g.y - cy(self));
    if (d < bestD) {
      best = g;
      bestD = d;
    }
  }
  if (best === undefined) return cmd;
  const dx = best.x - cx(self);
  const dy = best.y - cy(self);
  const step = (dx > GEM_AI_ARRIVE_PX ? Cmd.right : dx < -GEM_AI_ARRIVE_PX ? Cmd.left : 0) | (dy > GEM_AI_ARRIVE_PX ? Cmd.down : dy < -GEM_AI_ARRIVE_PX ? Cmd.up : 0);
  return step === 0 ? cmd : (cmd & ~MOVE) | step;
}
