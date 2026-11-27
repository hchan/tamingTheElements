import type Phaser from 'phaser';
import { MAX_PARTICLES, MAX_SPARKS, PARTICLES_PER_PATCH, PATCH_COLORS, SPARK_TICKS, particle, progress, type Particle } from './terrain-fx';
import { m } from './terrain-chip-icons';

/** Paints the ambient patch particles (motion only; `n` is 0 when reduced or no stage) and returns how many were drawn. */
export function paintParticles(
  f: Phaser.GameObjects.Graphics, stage: number, count: number, clock: number, patches: ArrayLike<number>,
  alpha: number, reduced: boolean, highContrast: boolean, pt: Particle,
): number {
  const n = reduced || stage === 0 ? 0 : Math.min(MAX_PARTICLES, count * PARTICLES_PER_PATCH);
  const color = PATCH_COLORS[stage - 1] ?? 0xffffff;
  for (let j = 0; j < n; j++) {
    const k = Math.floor(j / PARTICLES_PER_PATCH);
    particle(stage, k, j % PARTICLES_PER_PATCH, clock, patches[k * 4] ?? 0, patches[k * 4 + 1] ?? 0, patches[k * 4 + 2] ?? 0, patches[k * 4 + 3] ?? 0, pt);
    const a = pt.a * alpha;
    if (pt.len > 0) {
      f.lineStyle(4, 0x000000, a * 0.3).lineBetween(pt.x, pt.y, pt.x + pt.len, pt.y);
      f.lineStyle(1, highContrast ? 0xffffff : 0x9aa09a, a * (highContrast ? 1 : 0.55)).lineBetween(pt.x, pt.y, pt.x + pt.len, pt.y);
    } else {
      f.fillStyle(0x000000, a * 0.5).fillCircle(pt.x, pt.y, pt.r + 1.5);
      f.fillStyle(stage === 3 ? 0xe8d2a0 : stage === 1 && pt.r < 2.2 ? (highContrast ? 0xffd23f : m(0xffd23f)) : (highContrast ? color : m(color)), highContrast ? a : a * 0.7).fillCircle(pt.x, pt.y, pt.r);
    }
  }
  return n;
}

/** Paints the live block sparks (the pooled ring of MAX_SPARKS slots) and returns how many are live. */
export function paintSparks(
  f: Phaser.GameObjects.Graphics, sparkX: Float64Array, sparkY: Float64Array, sparkAt: Float64Array, clock: number, reduced: boolean,
): number {
  let sparks = 0;
  for (let s = 0; s < MAX_SPARKS; s++) {
    const age = clock - (sparkAt[s] ?? 0);
    if (age < 0 || age >= SPARK_TICKS) continue;
    sparks++;
    const r = reduced ? 16 : 8 + age * 1.4;
    const a = reduced ? 1 : 1 - progress(age, 0, SPARK_TICKS);
    for (let ray = 0; ray < 8; ray++) {
      const ang = (ray * Math.PI) / 4;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      f.lineStyle(5, 0x000000, a * 0.5).lineBetween((sparkX[s] ?? 0) + dx * r * 0.4, (sparkY[s] ?? 0) + dy * r * 0.4, (sparkX[s] ?? 0) + dx * r, (sparkY[s] ?? 0) + dy * r);
      f.lineStyle(3, ray % 2 === 0 ? 0xfff2b0 : 0xffffff, a).lineBetween((sparkX[s] ?? 0) + dx * r * 0.4, (sparkY[s] ?? 0) + dy * r * 0.4, (sparkX[s] ?? 0) + dx * r, (sparkY[s] ?? 0) + dy * r);
    }
  }
  return sparks;
}
