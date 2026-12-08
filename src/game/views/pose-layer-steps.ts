import type { RenderCharacter, RenderProjectile, RenderView } from '@core/index';
import { POSE_MS, PoseKind, MOVE_IN_TAU_MS, MOVE_OUT_TAU_MS, STAND_SPEED, STRIDE_PX, TELEPORT_PX, applyPose, follow, type Pose } from './pose-math';
import { settlePhase, WALK_FRAMES } from './locomotion';
import { SLOTS, type PoseClock } from './pose-layer-types';
import { abilityMotion, type MotionInput } from './pose-motion';
import type { PoseMelee } from './pose-melee';
import type { PoseSlots } from './pose-slots';
import type { FrameCtx } from './pose-frames';

/** The Arcade view handle (`RenderView.arcade()` when defined). */
export type ArcadeView = NonNullable<ReturnType<RenderView['arcade']>>;

/** What `trackWalk` measured for one character this frame (reused per frame, no allocation). */
export interface WalkStep {
  dist: number;
  ddx: number;
  ddy: number;
  walking: boolean;
  /** The smoothed move cue, 0 (standing) to 1 (walking). */
  m: number;
}

/**
 * Walk tracking for slot `i` drawn at (dx, dy): distance on screen, the walking flag and its edge, the move cue and the
 * stride phase (eased to the nearest cycle start once stopped). Writes the slot arrays and fills `out`.
 */
export function trackWalk(s: PoseSlots, clk: PoseClock, i: number, dx: number, dy: number, out: WalkStep): void {
  let dist = 0;
  if (s.have[i] === 1) {
    dist = Math.hypot(dx - (s.lx[i] ?? dx), dy - (s.ly[i] ?? dy));
    if (dist > TELEPORT_PX) dist = 0;
  }
  const ddx = dx - (s.lx[i] ?? dx);
  const ddy = dy - (s.ly[i] ?? dy);
  s.have[i] = 1;
  s.lx[i] = dx;
  s.ly[i] = dy;
  const dt = clk.dt;
  const walking = dt > 0 && (dist * 1000) / dt > STAND_SPEED;
  const wasWalking = s.moving[i] === 1;
  s.moving[i] = walking ? 1 : 0;
  if (walking !== wasWalking) {
    s.edge[i] = walking ? 1 : 2;
    s.edgeAt[i] = clk.animMs;
  }
  const m = (s.move[i] ?? 0) + ((walking ? 1 : 0) - (s.move[i] ?? 0)) * follow(dt, walking ? MOVE_IN_TAU_MS : MOVE_OUT_TAU_MS);
  s.move[i] = m;
  // Stopped: ease the stride to the nearest cycle start (no mid-stride pop), then zero once the move cue has faded.
  const ph = walking ? (s.phase[i] ?? 0) + dist : settlePhase(s.phase[i] ?? 0, dt, clk.reduced);
  s.phase[i] = !walking && m < 0.05 && ph % (WALK_FRAMES * STRIDE_PX) === 0 ? 0 : ph;
  out.dist = dist;
  out.ddx = ddx;
  out.ddy = ddy;
  out.walking = walking;
  out.m = m;
}

/** Arcade-only pose layers: guard squash, event pose, victory and ability motion. True when a lunge should leave afterimages. */
export function arcadePose(
  s: PoseSlots, clk: PoseClock, abil: PoseMelee, fc: FrameCtx, motion: MotionInput,
  p: Pose, c: RenderCharacter, i: number, ar: ArcadeView, w: WalkStep,
): boolean {
  const dt = clk.dt;
  const g = (s.guard[i] ?? 0) + ((ar.guarding(c.id) ? 1 : 0) - (s.guard[i] ?? 0)) * follow(dt, 70);
  s.guard[i] = g;
  if (!clk.reduced) {
    p.sy *= 1 - 0.1 * g;
    p.sx *= 1 + 0.04 * g;
  }
  const k = s.kind[i] ?? 0;
  if (k !== 0) {
    if (clk.animMs - (s.kindAt[i] ?? 0) >= (POSE_MS[k] ?? 0)) s.kind[i] = 0;
    else applyPose(p, k, clk.animMs - (s.kindAt[i] ?? 0), s.kindDir[i] ?? 1, s.kindPower[i] ?? 0, clk.reduced, clk.fxMs - (s.kindFxAt[i] ?? 0));
  }
  if (fc.victoryTeam === c.team) applyPose(p, PoseKind.victory, clk.animMs - fc.victoryAt, 1, 0, clk.reduced);
  motion.fxMs = clk.fxMs;
  motion.reduced = clk.reduced;
  motion.settleAt = abil.settleAt[i] ?? -1e9;
  motion.lunging = abil.lungeOn[i] === 1;
  motion.squeezeAt = abil.squeezeAt[i] ?? -1e9;
  motion.squeezeDir = abil.squeezeDir[i] ?? 1;
  motion.strikeAt = abil.strikeAt[i] ?? -1e9;
  motion.strikeDir = abil.strikeDir[i] ?? 1;
  return abilityMotion(p, motion, w.ddx, w.ddy, w.dist, dt);
}

/** The slot of the nearest same-team character to `p` among the slots seen so far (-1: none). */
export function nearestCasterSlot(s: PoseSlots, p: RenderProjectile): number {
  let best = -1;
  let bestD = Infinity;
  for (let j = 0; j < SLOTS; j++) {
    if (s.have[j] !== 1 || s.team[j] !== p.team) continue;
    const d = Math.abs((s.lx[j] ?? 0) - p.x) + Math.abs((s.ly[j] ?? 0) - p.y);
    if (d < bestD) {
      bestD = d;
      best = j;
    }
  }
  return best;
}
