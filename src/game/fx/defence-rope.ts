import type Phaser from 'phaser';
import { ICE_COLOR, ROPE_COLOR } from './defence-fx';
import { halfPoint, revealSegs } from './rope-arcs';

/** Snag root loops: [lift, colour, line width], dark under-rims first. */
const ROPE_LOOPS: readonly (readonly [number, number, number])[] = [[0, 0x2a1a08, 6], [1, 0x2a1a08, 6], [0, ROPE_COLOR, 3], [1, ROPE_COLOR, 3]];
const ropePt: [number, number] = [0, 0];

/** Frost shards at the feet: [x as a share of the width from the centre, height as a share of the fighter's]. */
const SHARDS: readonly (readonly [number, number])[] = [[-0.42, 0.11], [-0.2, 0.17], [0.05, 0.1], [0.24, 0.18], [0.43, 0.12]];

/**
 * A Freeze root (magic on): a pale ice patch round the feet with a few shards standing in it, drawn like the rope (far
 * half `back`, near half `front`) but still, so it is the same with reduced motion. A dark edge keeps it readable on snow.
 */
export function drawFrost(back: Phaser.GameObjects.Graphics, front: Phaser.GameObjects.Graphics, cx: number, by: number, w: number, h: number, highContrast: boolean): void {
  const fy = by + h * 0.88;
  back.fillStyle(ICE_COLOR, highContrast ? 0.75 : 0.5).fillEllipse(cx, fy, w * 1.1, h * 0.24);
  back.lineStyle(highContrast ? 4 : 2, 0x0d2b3a, 1).strokeEllipse(cx, fy, w * 1.1, h * 0.24);
  for (const [dx, height] of SHARDS) {
    const x = cx + dx * w;
    const base = fy + h * 0.06;
    front.fillStyle(ICE_COLOR, 1).fillTriangle(x - w * 0.06, base, x, base - h * height, x + w * 0.06, base);
    front.lineStyle(highContrast ? 3 : 1, 0x0d2b3a, 1).strokeTriangle(x - w * 0.06, base, x, base - h * height, x + w * 0.06, base);
  }
}

/**
 * Snag (FUN-DESIGN 2.20): two rope loops round the feet of the fighter drawn in box (`cx` centre, `by` top, `w`, `h`), a dark rim
 * under the rope colour (a shape cue). Pseudo-3D (P3D-3): the far half of each loop goes to `back` (behind the body), the near
 * half to `front`. `grow` is the ropeGrow progress, `pulse` the ropePulse radius scale. Returns the rope-coloured segments drawn per half.
 */
export function drawRope(back: Phaser.GameObjects.Graphics, front: Phaser.GameObjects.Graphics, cx: number, by: number, w: number, h: number, grow: number, highContrast: boolean, pulse = 1): number {
  let segs = 0;
  const fy = by + h * 0.88;
  for (const [k, color, lw] of ROPE_LOOPS) {
    const n = revealSegs(grow, k);
    if (n <= 0) continue;
    const rx = (w * (0.9 - k * 0.15) * pulse) / 2;
    const ry = (h * 0.22) / 2;
    const ey = fy - k * h * 0.12;
    const lineW = highContrast ? lw + 2 : lw;
    for (let f = 0; f < 2; f++) {
      const far = f === 0;
      const g = far ? back : front;
      g.lineStyle(lineW, color, 1).beginPath();
      for (let i = 0; i <= n; i++) {
        halfPoint(far, i, ropePt);
        if (i === 0) g.moveTo(cx + rx * ropePt[0], ey + ry * ropePt[1]);
        else g.lineTo(cx + rx * ropePt[0], ey + ry * ropePt[1]);
      }
      g.strokePath();
    }
    if (color === ROPE_COLOR) segs += n;
  }
  return segs;
}
