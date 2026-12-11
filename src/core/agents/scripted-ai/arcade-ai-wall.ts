import type { Aabb } from '../../math/aabb';
import { Cmd, type Command } from '../../sim/commands';
import { ARCADE_AI_WALL_HOLD_MELEE_PX, ARCADE_AI_WALL_HOLD_RANGED_PX, ARCADE_AI_WALL_HOLD_SLACK_PX, ARCADE_AI_WALL_NEAR_PX } from './arcade-ai-knobs';
import { stepX, stepY } from './arcade-ai-trap';

/** Wall hold, step-apart and hazard helpers of the Arcade AI layer (pure move out of arcade-ai.ts). */

/**
 * Step-apart for a stale fight whose two boxes overlap (a melee box starts at the edge, so overlapped fighters never hit;
 * both end up stuck in a wall corner). The movement bit away from `opp` on the axis with the most room to the wall, or
 * the other axis when that one is walled; 0 when the boxes are not overlapped. Ties (equal centres) go right/down.
 */
export function stepApart(self: Aabb, opp: Aabb, pf: Aabb): Command {
  const dx = self.x + self.w / 2 - (opp.x + opp.w / 2);
  const dy = self.y + self.h / 2 - (opp.y + opp.h / 2);
  if (Math.abs(dx) * 2 >= self.w + opp.w || Math.abs(dy) * 2 >= self.h + opp.h) return 0;
  const room = (bit: Command): number =>
    bit === Cmd.right ? pf.x + pf.w - (self.x + self.w) : bit === Cmd.left ? self.x - pf.x : bit === Cmd.down ? pf.y + pf.h - (self.y + self.h) : self.y - pf.y;
  const bx = dx >= 0 ? Cmd.right : Cmd.left;
  const by = dy >= 0 ? Cmd.down : Cmd.up;
  // The axis along which the foe is further off (so the gap opens fastest), unless that way is walled.
  const [first, second] = Math.abs(dx) / (self.w + opp.w) >= Math.abs(dy) / (self.h + opp.h) ? [bx, by] : [by, bx];
  return room(first) > 0 ? first : room(second) > 0 ? second : first === bx ? (dx >= 0 ? Cmd.left : Cmd.right) : dy >= 0 ? Cmd.up : Cmd.down;
}

const MOVE_BITS = Cmd.up | Cmd.down | Cmd.left | Cmd.right;

/**
 * Wall hold (SIM_VERSION 85, Hard only): `cmd` for a hero whose foe is pinned at a side wall (within ARCADE_AI_WALL_NEAR_PX, with
 * `self` on the field side; equal centres count as "foe at the wall") and level with it. Overlapped boxes get the walking bit
 * away from the foe (`stepApart` when there is no room that way), whether or not the foe is stunned or rooted; closer than the hold
 * gap (melee or ranged) minus the slack the hero backs off, and inside the band it stops walking in and keeps its attack bits.
 * `extra` (SIM_VERSION 121, integer px) is added to the MELEE hold only: the drawn overhang of the two heroes toward each other.
 * Away from the walls overlapped boxes also step apart (SIM_VERSION 130). One movement bit at most, never a diagonal. Farther than the hold gap, or with no vertical overlap, `cmd` is unchanged.
 */
export function wallHold(self: Aabb, opp: Aabb, cmd: Command, pf: Aabb, ranged: boolean, extra = 0): Command {
  const sc = self.x + self.w / 2;
  const oc = opp.x + opp.w / 2;
  const left = opp.x - pf.x <= ARCADE_AI_WALL_NEAR_PX && oc <= sc;
  const right = !left && pf.x + pf.w - (opp.x + opp.w) <= ARCADE_AI_WALL_NEAR_PX && oc >= sc;
  if (!left && !right) {
    // Open field (ai-stunned-overlap-open-field): overlapped boxes still step apart, stunned or rooted foe included.
    const open = stepApart(self, opp, pf);
    return open === 0 ? cmd : (cmd & ~MOVE_BITS) | open;
  }
  const dyc = self.y + self.h / 2 - (opp.y + opp.h / 2);
  if (Math.abs(dyc) * 2 >= self.h + opp.h) return cmd;
  const gap = left ? self.x - (opp.x + opp.w) : opp.x - (self.x + self.w);
  const towardBit = left ? Cmd.left : Cmd.right;
  const awayBit = left ? Cmd.right : Cmd.left;
  const room = left ? pf.x + pf.w - (self.x + self.w) : self.x - pf.x;
  if (gap < 0) {
    if (room > 0) return (cmd & ~MOVE_BITS) | awayBit;
    const apart = stepApart(self, opp, pf);
    return apart === 0 ? cmd : (cmd & ~MOVE_BITS) | apart;
  }
  const hold = ranged ? ARCADE_AI_WALL_HOLD_RANGED_PX : ARCADE_AI_WALL_HOLD_MELEE_PX + extra;
  if (gap > hold) return cmd;
  if (gap < hold - ARCADE_AI_WALL_HOLD_SLACK_PX && room > 0) return (cmd & ~MOVE_BITS) | awayBit;
  return cmd & ~towardBit;
}

/** True when box `self` moved by (`dx`, `dy`) overlaps hazard box `hz` (the sim's own overlap test, systems/arcade/hazard.ts). */
function inHazardBox(self: Aabb, hz: Aabb, dx: number, dy: number): boolean {
  const x = self.x + dx;
  const y = self.y + dy;
  return x < hz.x + hz.w && hz.x < x + self.w && y < hz.y + hz.h && hz.y < y + self.h;
}

/**
 * Hazard dodge (stage hazards): the movement bit of the shortest walk out of hazard box `hz` that leaves `self` inside
 * `pf` (ties: right, left, down, up), or 0 when `self` is not in the box or no way out fits (a tide's box is the whole
 * field; a lava lane leaves only left and right, a gust band only up and down).
 */
export function hazardExit(self: Aabb, hz: Aabb, pf: Aabb): Command {
  if (!inHazardBox(self, hz, 0, 0)) return 0;
  let best: Command = 0;
  let bestDist = Infinity;
  const consider = (bit: Command, dist: number, fits: boolean): void => {
    if (fits && dist < bestDist) {
      best = bit;
      bestDist = dist;
    }
  };
  consider(Cmd.right, hz.x + hz.w - self.x, hz.x + hz.w + self.w <= pf.x + pf.w);
  consider(Cmd.left, self.x + self.w - hz.x, hz.x - self.w >= pf.x);
  consider(Cmd.down, hz.y + hz.h - self.y, hz.y + hz.h + self.h <= pf.y + pf.h);
  consider(Cmd.up, self.y + self.h - hz.y, hz.y - self.h >= pf.y);
  return best;
}

/**
 * Hazard keep-out: the movement bits `move` without each axis whose ARCADE_AI_TRAP_LOOK_PX step would take `self` from
 * outside hazard box `hz` into it (the vertical one too when only the diagonal step enters), so a fighter that walked
 * out of a warning does not walk straight back in. `move` as it is from inside the box.
 */
export function hazardKeepOut(self: Aabb, hz: Aabb, move: Command): Command {
  if (move === 0 || inHazardBox(self, hz, 0, 0)) return move;
  let out = move;
  if (inHazardBox(self, hz, stepX(out), 0)) out &= ~(Cmd.left | Cmd.right);
  if (inHazardBox(self, hz, 0, stepY(out))) out &= ~(Cmd.up | Cmd.down);
  if (inHazardBox(self, hz, stepX(out), stepY(out))) out &= ~(Cmd.up | Cmd.down);
  return out;
}
