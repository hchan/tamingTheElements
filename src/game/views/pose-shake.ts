import type Phaser from 'phaser';

/** Wall-clock slack past a shake's own duration before it is cut (a slow or throttled frame may still finish it normally). */
export const SHAKE_GRACE_MS = 1000;

/** The slice of Phaser's Shake effect the guard reads. */
export interface ShakeLike {
  isRunning: boolean;
  duration: number;
  reset(): void;
}

const started = new WeakMap<object, number>();

/**
 * Hard end for a camera shake. Phaser ends it only when the frame deltas fed to the camera add up to its duration, so when
 * the loop stops feeding deltas (a throttled or hidden first page, a frame stall) `isRunning` stays true for seconds. This
 * notes when a run was first seen and resets the effect once `duration + SHAKE_GRACE_MS` of wall clock has passed.
 * Returns whether the shake is still running.
 */
export function guardShake(fx: ShakeLike, nowMs: number): boolean {
  if (!fx.isRunning) {
    started.delete(fx);
    return false;
  }
  const t0 = started.get(fx);
  if (t0 === undefined) {
    started.set(fx, nowMs);
    return true;
  }
  if (nowMs - t0 > fx.duration + SHAKE_GRACE_MS) {
    fx.reset();
    started.delete(fx);
    return false;
  }
  return true;
}

/** Camera shake decays quadratically with its progress instead of holding its strength and stopping dead. */
export class ShakeDecay {
  private shaking = false;
  private shakeX = 0;
  private shakeY = 0;

  update(scene: Phaser.Scene, nowMs: number = performance.now()): void {
    const fx = scene.cameras.main.shakeEffect;
    if (!guardShake(fx, nowMs)) {
      this.shaking = false;
      return;
    }
    if (!this.shaking) {
      this.shaking = true;
      this.shakeX = fx.intensity.x;
      this.shakeY = fx.intensity.y;
    }
    const k = 1 - fx.progress;
    fx.intensity.set(this.shakeX * k * k, this.shakeY * k * k);
  }
}
