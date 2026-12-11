import type Phaser from 'phaser';
import { ECHO_SPRITE } from '../fx/echo-afterimage';
import type { CharacterView } from './character-view';
import type { FlashGate } from '../fx/flash-gate';
import { echoGhostDue } from './idle-motif';
import { CAST_HOLD_MS, shadowFor, type ShadowPose } from './pose-depth';
import type { PoseDepthState } from './pose-depth-state';
import { STRIDE_PX, breathe, follow, leanFor, type Pose } from './pose-math';
import type { PoseMelee } from './pose-melee';
import { AFTER_GAP_PX } from './pose-layer-consts';
import { posePivot, type PoseClock } from './pose-layer-types';
import type { PoseSlots } from './pose-slots';
import type { PoseVfx } from './pose-vfx';

/** Applies `p` about the feet point (fx, fy) of the visual box the image was just fitted to; false when `p` is the rest pose (nothing moved). */
export function placePose(img: Phaser.GameObjects.Image, fx: number, fy: number, p: Pose): boolean {
  const still = Math.abs(p.sx - 1) + Math.abs(p.sy - 1) + Math.abs(p.rot) + Math.abs(p.ox) + Math.abs(p.oy) + Math.abs(1 - p.alpha);
  if (still < 1e-4) {
    if (img.rotation !== 0) img.setRotation(0);
    return false;
  }
  posePivot(img, fx, fy, p);
  return true;
}

/** The procedural lean (towards the heading or the aim), breathing and step bob of a legacy-art character without a sheet row. */
export function proceduralIdle(
  p: Pose, s: PoseSlots, clk: PoseClock, i: number, walking: boolean, heading: number, face: number, m: number, b: number,
): void {
  const target = (heading >= 0 ? leanFor(heading) * m * (1 - b) : 0) + (walking || (face & 1) === 0 ? 0 : leanFor(face) * 0.4);
  s.lean[i] = (s.lean[i] ?? 0) + (target - (s.lean[i] ?? 0)) * follow(clk.dt, 90);
  p.rot = s.lean[i] ?? 0;
  breathe(p, clk.animMs + i * 370, 1 - m);
  p.oy -= 1.5 * Math.abs(Math.sin(((s.phase[i] ?? 0) / STRIDE_PX) * Math.PI)) * m;
}

/** What the end-of-character pass reads: the layer's clocks, slot data, depth state and ghost gate. */
export interface FinishCtx {
  readonly s: PoseSlots;
  readonly clk: PoseClock;
  readonly abil: PoseMelee;
  readonly depth: PoseDepthState;
  readonly vfx: Pick<PoseVfx, 'afterimage'>;
  readonly echoGate: FlashGate;
  readonly shadowOut: ShadowPose;
}

/** Lunge afterimages (every AFTER_GAP_PX walked while lunging) and the idle afterimage of signature heroes other than Echo (Hyalia). */
export function afterimages(
  f: FinishCtx, img: Phaser.GameObjects.Image, i: number, sprite: string, signature: string | undefined, dist: number, lungeTrail: boolean, calm: number, tick: number,
): void {
  const { s, clk, abil, depth, vfx } = f;
  if (!clk.arcade) return;
  if (abil.lungeOn[i] === 1 && !clk.reduced) {
    abil.lungeAcc[i] = (abil.lungeAcc[i] ?? 0) + dist;
    if ((abil.lungeAcc[i] ?? 0) >= AFTER_GAP_PX && lungeTrail) {
      abil.lungeAcc[i] = 0;
      vfx.afterimage(img, s.elem[i] ?? 0, clk.reduced);
    }
  }
  // Standing, not casting, FlashGate-limited; Echo's own ghost is the tuned fx/echo-afterimage.ts (one ghost, not two).
  if (!clk.reduced && signature === 'afterimage' && sprite !== ECHO_SPRITE && calm > 0.9 && clk.fxMs - (depth.castAt[i] ?? -1e9) > CAST_HOLD_MS
    && echoGhostDue(tick, i) && f.echoGate.allow(i, tick)) vfx.afterimage(img, s.elem[i] ?? 0, false);
}

/** The lifted-hero shadow (Arcade depth step), when the character is off the ground. */
export function liftShadow(f: FinishCtx, i: number, bh: number, v: Pick<CharacterView, 'shadowPose'>): void {
  const z = f.depth.z[i] ?? 0;
  if (!f.clk.arcade || z <= 0.001) return;
  const o = shadowFor(z, bh, f.shadowOut);
  v.shadowPose(o.dx, o.dy, o.scaleMul, o.alphaMul);
}
