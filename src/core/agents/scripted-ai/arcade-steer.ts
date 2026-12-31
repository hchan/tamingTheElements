import { SNAG_RANGE_PX, SNAG_WIDTH_PX, SUPER_CHORD_TICKS, SUPER_COST } from '../../data/arcade';
import { SUPER_BURST, SUPER_QUAKE_RING_PX, SUPER_SPECS, SuperShape, quakeRingSide } from '../../data/arcade-supers';
import type { Aabb } from '../../math/aabb';
import { Cmd, type Command } from '../../sim/commands';
import type { ArcadeView, FighterView, ObservationView, RockView } from '../agent';

/** Pure geometry and steering helpers of the Arcade scripted AI (split from arcade.ts, no logic change). */

export const MOVE = Cmd.up | Cmd.down | Cmd.left | Cmd.right;
export const ATTACK = Cmd.primary | Cmd.secondary;

/**
 * The movement bit that faces `self` towards `opp` so its super (`superId`, `SuperSpec`) reaches `opp`; 0 when no 4-way
 * facing would. A beam is a band (`size` across, from the caster's centre to the wall on its facing side); a vortex and
 * a quake are squares centred on the caster (the quake's reach is its last ring), so the facing only picks the nearer
 * axis; a tidal wall spans the whole arena across its path, so any opponent on the facing side is hit.
 */
export function superFacing(self: FighterView, opp: FighterView, superId = 0): Command {
  const spec = SUPER_SPECS[superId] ?? SUPER_BURST;
  const cx = self.x + self.w / 2;
  const cy = self.y + self.h / 2;
  const dx = opp.x + opp.w / 2 - cx;
  const dy = opp.y + opp.h / 2 - cy;
  const horizontal = dx >= 0 ? Cmd.right : Cmd.left;
  const vertical = dy >= 0 ? Cmd.down : Cmd.up;
  if (spec.shape === SuperShape.tide) return Math.abs(dx) >= Math.abs(dy) ? horizontal : vertical;
  if (spec.shape !== SuperShape.beam) {
    const reach = spec.shape === SuperShape.quake
      ? quakeRingSide(SUPER_QUAKE_RING_PX.length - 1, spec.scalePm, self.w)
      : spec.size;
    const half = reach / 2;
    if (opp.x >= cx + half || opp.x + opp.w <= cx - half || opp.y >= cy + half || opp.y + opp.h <= cy - half) return 0;
    return Math.abs(dx) >= Math.abs(dy) ? horizontal : vertical;
  }
  const half = spec.size / 2;
  if (opp.y < cy + half && opp.y + opp.h > cy - half) return horizontal;
  if (opp.x < cx + half && opp.x + opp.w > cx - half) return vertical;
  return 0;
}

/**
 * The two movement bits of the diagonal from `self` to `opp` when a diagonal shot from `self`'s centre would meet `opp`
 * (centres off both axes by more than half the opponent's size, and the two offsets within half its height of each
 * other); 0 otherwise. A diagonal shot moves +-speed on both axes, so it stays on that line.
 */
export function diagonalLine(self: FighterView, opp: FighterView): Command {
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax <= opp.w / 2 || ay <= opp.h / 2 || Math.abs(ax - ay) > opp.h / 2) return 0;
  return (dx > 0 ? Cmd.right : Cmd.left) | (dy > 0 ? Cmd.down : Cmd.up);
}

/** `pressStep` stops closing in this many px (centre to centre) from the opponent. */
export const ARCADE_AI_PRESS_MIN_PX = 120;

/**
 * `cmd` with its movement replaced by one step towards `opp` along the axis they share (centres within half the
 * opponent's height or width), unless they are already within ARCADE_AI_PRESS_MIN_PX on it, share no axis, or `cmd`
 * fires along another direction (the step would turn the shot).
 */
export function pressStep(self: FighterView, opp: FighterView, cmd: Command): Command {
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  let bit = 0;
  if (Math.abs(dy) <= opp.h / 2 && Math.abs(dx) > ARCADE_AI_PRESS_MIN_PX) bit = dx > 0 ? Cmd.right : Cmd.left;
  else if (Math.abs(dx) <= opp.w / 2 && Math.abs(dy) > ARCADE_AI_PRESS_MIN_PX) bit = dy > 0 ? Cmd.down : Cmd.up;
  if (bit === 0) return cmd;
  if ((cmd & ATTACK) !== 0 && (cmd & MOVE) !== 0 && (cmd & MOVE) !== bit) return cmd;
  return (cmd & ~MOVE) | bit;
}

/** True when ability slot `slot` is off cooldown and is not the Snag slot (`snagSlot`; Snag never chains). */
export function slotReady(view: ObservationView, slot: number, snagSlot: number): boolean {
  return slot !== snagSlot && (view.cooldowns[slot] ?? 1) === 0;
}

/**
 * Follow-up (combo chaining): `cmd` with its movement replaced by one step that brings `self` onto a line it shares with
 * the (stunned, so still) opponent: along the axis with the smaller offset, towards it, when that offset is more than
 * half the opponent's size; `cmd` when a line is already shared. Once the lines match, the base AI's own shot fires.
 */
export function alignStep(self: FighterView, opp: FighterView, cmd: Command): Command {
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  const offX = Math.abs(dx) > opp.w / 2;
  const offY = Math.abs(dy) > opp.h / 2;
  if (!offX || !offY) return cmd;
  const bit = Math.abs(dy) <= Math.abs(dx) ? (dy > 0 ? Cmd.down : Cmd.up) : dx > 0 ? Cmd.right : Cmd.left;
  return (cmd & ~MOVE) | bit;
}

/**
 * `cmd` without the attack press that would complete a primary and secondary super chord (FUN-DESIGN 2.12), when a
 * chord would start a super (a bar of meter, no super running): a new secondary press goes when primary is new too or
 * was pressed SUPER_CHORD_TICKS or fewer game ticks ago, then a new primary press goes on the same test against
 * secondary.
 */
export function avoidChord(a: ArcadeView, cmd: Command): Command {
  if (a.meter < SUPER_COST || a.superActive) return cmd;
  const rise = cmd & ~a.prevCmd;
  const recent = (age: number): boolean => age >= 0 && age <= SUPER_CHORD_TICKS;
  if ((rise & Cmd.secondary) !== 0 && ((rise & Cmd.primary) !== 0 || recent(a.primaryAge))) return cmd & ~Cmd.secondary;
  if ((rise & Cmd.primary) !== 0 && recent(a.secondaryAge)) return cmd & ~Cmd.primary;
  return cmd;
}

/** Rock avoidance (FUN-DESIGN 2.15): the look-ahead step in px, how many `W.tick` ticks a chosen slide is held, and the line samples. */
export const ARCADE_AI_ROCK_STEP = 8;
export const ARCADE_AI_SLIDE_TICKS = 30;
/** SIM_VERSION 83: the wall look-ahead, px. A wall only reverts the out-of-arena axis (walls slide), so it needs to cover just the smallest real step. */
export const ARCADE_AI_WALL_PROBE = 3;
const LINE_SAMPLES = 16;

export const hitsRock = (r: RockView, x: number, y: number, w: number, h: number): boolean =>
  x < r.x + r.w && r.x < x + w && y < r.y + r.h && r.y < y + h;

/** Does the box swept from (x, y) by (dx, dy) touch the rock? Exact for every per-axis step up to (dx, dy), where a rock stops the whole step. */
export const sweptHits = (r: RockView, x: number, y: number, w: number, h: number, dx: number, dy: number): boolean =>
  hitsRock(r, dx < 0 ? x + dx : x, dy < 0 ? y + dy : y, w + Math.abs(dx), h + Math.abs(dy));

/** The movement bits `cmd` holds, as a step (left/right and up/down cancel). */
export const stepOf = (cmd: Command): readonly [number, number] => [
  ((cmd & Cmd.right) !== 0 ? ARCADE_AI_ROCK_STEP : 0) - ((cmd & Cmd.left) !== 0 ? ARCADE_AI_ROCK_STEP : 0),
  ((cmd & Cmd.down) !== 0 ? ARCADE_AI_ROCK_STEP : 0) - ((cmd & Cmd.up) !== 0 ? ARCADE_AI_ROCK_STEP : 0),
];

/** The first rock on the straight line between the two centres (sampled at LINE_SAMPLES + 1 points), or undefined. */
export function rockOnLine(self: Aabb, opp: Aabb, rocks: readonly RockView[]): RockView | undefined {
  const cx = self.x + self.w / 2;
  const cy = self.y + self.h / 2;
  const dx = opp.x + opp.w / 2 - cx;
  const dy = opp.y + opp.h / 2 - cy;
  for (let i = 1; i < LINE_SAMPLES; i++) {
    const px = cx + (dx * i) / LINE_SAMPLES;
    const py = cy + (dy * i) / LINE_SAMPLES;
    const r = rocks.find((k) => hitsRock(k, px, py, 0, 0));
    if (r !== undefined) return r;
  }
  return undefined;
}

/**
 * Run Away / Run Towards (SIM_VERSION 89, Normal and Hard; FUN-DESIGN 2.29). A ranged hero runs away once the foe is within
 * ARCADE_AI_RUN_NEAR_PX (centre Chebyshev distance) and breaks the run past ARCADE_AI_RUN_FAR_PX, when cornered, or after
 * ARCADE_AI_RUN_STILL_TICKS free ticks without moving; a melee hero runs in from CHARGE_AI_MIN_DIST while its Charge is on cooldown.
 */
export const ARCADE_AI_RUN_NEAR_PX = 260;
export const ARCADE_AI_RUN_FAR_PX = 520;
export const ARCADE_AI_RUN_STILL_TICKS = 10;

/** The 8 px of room a Run Away needs (RUN_EDGE_PX) to keep a component. */
const RUN_ROOM_PX = 8;

/** True when a Run Away from `opp` has nowhere to go: both components of the away step are blocked by the playfield edge (the sim's `runDirection` rule, without the perpendicular escape). Rocks do not count: the run goes round them, and where none can be passed the still-tick check ends it. */
export function runCornered(self: FighterView, opp: FighterView, pf: { x: number; y: number; w: number; h: number }): boolean {
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const sx = ax * 2 <= ay ? 0 : dx > 0 ? -1 : dx < 0 ? 1 : 0;
  const sy = ay * 2 <= ax ? 0 : dy > 0 ? -1 : dy < 0 ? 1 : 0;
  const roomX = sx < 0 ? self.x - pf.x : pf.x + pf.w - self.x - self.w;
  const roomY = sy < 0 ? self.y - pf.y : pf.y + pf.h - self.y - self.h;
  return (sx === 0 || roomX < RUN_ROOM_PX) && (sy === 0 || roomY < RUN_ROOM_PX);
}

/** Game ticks without any HP change on the field after which the AI stops retreating and presses (no stalemates). */
export const ARCADE_AI_STALE_TICKS = 400;
/** Stage 2 (800 quiet ticks): half the defensive plans, no guard reflex, walk in even under threat, break 1v1 shot clashes. */
export const ARCADE_AI_STALE2_TICKS = 800;
/** Stage 3 (1100 quiet ticks, below the 1500-tick stalemate end): no defence, press every ready move. */
export const ARCADE_AI_STALE3_TICKS = 1100;

/**
 * Snag (FUN-DESIGN 2.20): the movement bit that faces `opp` along an axis where the SNAG_RANGE_PX x SNAG_WIDTH_PX throw
 * reaches it (its box overlaps the band along the axis, within range of `self`'s edge), else 0.
 */
export function snagLane(self: FighterView, opp: FighterView): Command {
  const dx = opp.x + opp.w / 2 - (self.x + self.w / 2);
  const dy = opp.y + opp.h / 2 - (self.y + self.h / 2);
  const gapX = Math.abs(dx) - (self.w + opp.w) / 2;
  const gapY = Math.abs(dy) - (self.h + opp.h) / 2;
  // Overlapped boxes: the rope starts at the thrower's edge, behind the foe, and misses (a wasted cooldown; WP-snag-tune).
  if (gapX < 0 && gapY < 0) return 0;
  if (Math.abs(dy) * 2 < SNAG_WIDTH_PX + opp.h && gapX < SNAG_RANGE_PX) return dx >= 0 ? Cmd.right : Cmd.left;
  if (Math.abs(dx) * 2 < SNAG_WIDTH_PX + opp.w && gapY < SNAG_RANGE_PX) return dy >= 0 ? Cmd.down : Cmd.up;
  return 0;
}

/** True when the two boxes overlap (the Snag rope would start behind the foe). */
export function boxesOverlap(a: FighterView, b: FighterView): boolean {
  return Math.abs(b.x + b.w / 2 - (a.x + a.w / 2)) * 2 < a.w + b.w && Math.abs(b.y + b.h / 2 - (a.y + a.h / 2)) * 2 < a.h + b.h;
}
