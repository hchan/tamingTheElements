import type Phaser from 'phaser';
import { TAU } from '../fx/tau';

/** Pure 2D-canvas painters for the Void stage band (no scene state; see void-stage.ts). */
export type Ctx2D = NonNullable<ReturnType<Phaser.Textures.CanvasTexture['getContext']>>;

/** Deterministic 0..1 hash of two integers (no Math.random: reruns paint the same band). */
export function voidHash(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function glowAt(g: Ctx2D, x: number, y: number, rx: number, ry: number, rgb: string, a: number): void {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  const grd = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  grd.addColorStop(0, `rgba(${rgb},${String(a)})`);
  grd.addColorStop(0.45, `rgba(${rgb},${String(a * 0.35)})`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();
}

export function poly(g: Ctx2D, pts: readonly number[]): void {
  g.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    if (i === 0) g.moveTo(pts[i] ?? 0, pts[i + 1] ?? 0);
    else g.lineTo(pts[i] ?? 0, pts[i + 1] ?? 0);
  }
  g.closePath();
}

/** One floating monolith: a tapered, slightly tilted slab with a lit edge and a base haze. */
export function monolith(g: Ctx2D, cx: number, base: number, w: number, h: number, tilt: number, seed: number): void {
  const top = base - h;
  const pts = [cx - w / 2 + tilt, base, cx - w * 0.3 + tilt * 1.6, top + h * 0.12, cx + tilt * 2, top, cx + w * 0.34 + tilt * 1.6, top + h * 0.1, cx + w / 2 + tilt, base];
  const body = g.createLinearGradient(0, top, 0, base);
  body.addColorStop(0, 'rgb(16,10,32)');
  body.addColorStop(1, 'rgb(34,22,62)');
  g.fillStyle = body;
  poly(g, pts);
  g.fill();
  // The lit flank, facing the horizon glow.
  g.fillStyle = `rgba(170,130,230,${String(0.16 + 0.1 * voidHash(seed, 1))})`;
  poly(g, [cx + tilt * 2, top, cx + w * 0.34 + tilt * 1.6, top + h * 0.1, cx + w / 2 + tilt, base, cx + w * 0.08 + tilt, base]);
  g.fill();
  g.strokeStyle = 'rgba(214,180,255,0.7)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(cx + tilt * 2, top);
  g.lineTo(cx + w * 0.34 + tilt * 1.6, top + h * 0.1);
  g.lineTo(cx + w / 2 + tilt, base);
  g.stroke();
  // A faint rune scratched on the face.
  if (voidHash(seed, 2) > 0.45 && h > 34) {
    g.strokeStyle = 'rgba(214,180,255,0.35)';
    g.beginPath();
    g.arc(cx + tilt * 1.2, top + h * 0.42, w * 0.13, 0, TAU);
    g.moveTo(cx + tilt * 1.2, top + h * 0.42 - w * 0.2);
    g.lineTo(cx + tilt * 1.2, top + h * 0.42 + w * 0.2);
    g.stroke();
  }
}

/** A hooded watcher on a terrace: rounded hood, tapering shoulders; some hold up a pale lit charm. */
export function watcher(g: Ctx2D, x: number, base: number, s: number, shade: number, lit: boolean): void {
  g.fillStyle = `rgb(${String(Math.round(18 + shade * 26))},${String(Math.round(12 + shade * 18))},${String(Math.round(34 + shade * 40))})`;
  g.beginPath();
  g.moveTo(x - 6 * s, base);
  g.quadraticCurveTo(x - 6.5 * s, base - 11 * s, x - 2.5 * s, base - 14 * s);
  g.arc(x, base - 17.5 * s, 3.6 * s, Math.PI * 0.85, Math.PI * 0.15, false);
  g.quadraticCurveTo(x + 6.5 * s, base - 11 * s, x + 6 * s, base);
  g.closePath();
  g.fill();
  if (lit) {
    glowAt(g, x + 5 * s, base - 15 * s, 8 * s, 8 * s, '226,200,255', 0.55);
    g.fillStyle = 'rgba(244,232,255,0.9)';
    g.beginPath();
    g.arc(x + 5 * s, base - 15 * s, 1.1 * s, 0, TAU);
    g.fill();
  }
}
