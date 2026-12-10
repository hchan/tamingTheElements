import type Phaser from 'phaser';
import { mute } from './grim-fx';
import type { Particle } from './weather-fx';

/** Weather glyph and particle strokes (split from `weather-paint.ts`, no behaviour change; re-exported there). */

/** Edge of the glyph box in px (re-exported by weather-paint as GLYPH). */
export const GLYPH = 26;

/** Draws one weather particle (`pt`) of `kind` at `fade`: nothing for the sun, a rimmed grain or mote, or a dark-backed streak. */
export function paintParticle(fall: Phaser.GameObjects.Graphics, kind: number, color: number, pt: Particle, fade: number): void {
  // No drawn sun ray: three hard-edged diagonal wedges read as a stray beam across the fire stage (QA r28). The warm sky tint, the
  // badge and the ember/haze particle layer carry the sun; the ray paths stay in weather-fx for tests.
  if (kind === 1) return;
  if (pt.r > 0) {
    // A dark rim, then the grain or mote: readable on light and dark arenas alike.
    fall.fillStyle(0x000000, pt.a * fade * 0.22).fillCircle(pt.x, pt.y, pt.r + 2);
    fall.fillStyle(kind === 5 ? 0x3a1f66 : mute(color), pt.a * fade * 0.8).fillCircle(pt.x, pt.y, pt.r);
  } else {
    fall.lineStyle(4, 0x000000, pt.a * fade * 0.15).lineBetween(pt.x, pt.y, pt.x + pt.dx, pt.y + pt.dy);
    fall.lineStyle(1.5, mute(color), pt.a * fade * 0.8).lineBetween(pt.x, pt.y, pt.x + pt.dx, pt.y + pt.dy);
  }
}

/**
 * The weather's glyph in a GLYPH box centred on (x, y): a sun with rays, three rain drops, blown sand lines and grains,
 * three wind lines, an eclipsed sun (a dark disc in a bright ring). Shape, not colour, tells them apart.
 */
export function glyph(g: Phaser.GameObjects.Graphics, kind: number, x: number, y: number, color: number): void {
  const r = GLYPH / 2;
  switch (kind) {
    case 1:
      g.fillStyle(color, 1).fillCircle(x, y, r * 0.5);
      g.lineStyle(3, color, 1);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        g.lineBetween(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68, x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      break;
    case 2:
      g.fillStyle(color, 1);
      for (const [dx, dy] of [[-0.55, -0.2], [0.05, 0.25], [0.6, -0.25]] as const) {
        const cx = x + dx * r;
        const cy = y + dy * r;
        g.fillTriangle(cx, cy - r * 0.6, cx - r * 0.25, cy, cx + r * 0.25, cy).fillCircle(cx, cy, r * 0.25);
      }
      break;
    case 3:
      g.lineStyle(3, color, 1);
      for (let k = -1; k <= 1; k++) g.lineBetween(x - r, y + k * r * 0.6, x + r * (0.4 - 0.3 * k), y + k * r * 0.6);
      g.fillStyle(color, 1).fillCircle(x + r * 0.8, y - r * 0.3, 2).fillCircle(x + r * 0.9, y + r * 0.3, 2);
      break;
    case 4:
      g.lineStyle(3, color, 1);
      for (let k = -1; k <= 1; k++) {
        const ly = y + k * r * 0.6;
        g.lineBetween(x - r, ly, x + r * (0.7 - 0.25 * Math.abs(k)), ly);
        g.strokeCircle(x + r * (0.7 - 0.25 * Math.abs(k)), ly - r * 0.2, r * 0.2);
      }
      break;
    default:
      g.fillStyle(color, 1).fillCircle(x, y, r);
      g.fillStyle(0x10061e, 1).fillCircle(x + r * 0.15, y, r * 0.78);
  }
}
