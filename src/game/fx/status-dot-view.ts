import type Phaser from 'phaser';
import { glowPair, hash01, paintEmbers, embers, softFill, softStroke, toPts } from './grim-fx';

/**
 * In-world loops for the over-time and roster statuses (burning 18, venom 19, mending 20, wound 17, thorns 16), the caster-side
 * kindled prime (15), the hidden CC ward (14) and the stronger super-armour shell (8). Split from status-fx-view.ts; same conventions: muted colours,
 * a distinct silhouette per status (licks, drips, rising pluses, slash, spikes, orbiting spark), `reduced` = a static pose.
 */
type Pair = ReturnType<typeof glowPair>;
interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Statuses drawn by `drawDotLoop`. */
export const DOT_LOOP_STATUSES: ReadonlySet<number> = new Set([8, 14, 15, 16, 17, 18, 19, 20]);

export function drawDotLoop(pair: Pair, gfx: Phaser.GameObjects.Graphics, glow: Phaser.GameObjects.Graphics, status: number, color: number, b: Body, now: number, a: number, reduced: boolean, id: number): void {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const t = reduced ? 0 : now;
  switch (status) {
    case 18: {
      // BURNING: flame licks rising off the shoulders and back, each tongue flickering at its own pace.
      for (let k = 0; k < 5; k++) {
        const base = hash01(k, id) ;
        const x = b.x + b.w * (0.15 + 0.7 * (k / 4));
        const y0 = b.y + b.h * (0.55 + base * 0.3);
        const lift = b.h * (0.22 + base * 0.12) * (reduced ? 0.8 : 0.75 + 0.25 * Math.sin(t * 0.25 + k * 1.7));
        const sway = reduced ? 0 : Math.sin(t * 0.17 + k * 2.3) * 4;
        softFill(gfx, [x - 6, y0, x + sway, y0 - lift, x + 6, y0], color, 4 * a);
        softStroke(pair, toPts([x - 5, y0, x + sway * 0.6, y0 - lift * 0.55, x + sway, y0 - lift]), false, color, 0.8 * a, 0.45);
      }
      paintEmbers(glow, embers(cx, cy, b.w * 0.5, t, reduced, 8, id + 180), color, 0.6 * a);
      break;
    }
    case 19: {
      // VENOM: sickly drops sliding down the body and pooling motes at the feet; they fall, never rise.
      for (let i = 0; i < 6; i++) {
        const u = reduced ? 0.3 + (i % 3) * 0.2 : (t * (0.012 + hash01(i, id) * 0.01) + hash01(i, id + 1)) % 1;
        const x = b.x + b.w * (0.15 + hash01(i, id + 2) * 0.7);
        const y = b.y + b.h * (0.15 + u * 0.8);
        const al = Math.sin(u * Math.PI) * a;
        softStroke(pair, toPts([x, y - 7, x, y]), false, color, 0.9 * al, 0.4);
        glow.fillStyle(color, 0.7 * al).fillCircle(x, y + 1, 2.2);
      }
      glow.fillStyle(color, 0.3 * a).fillEllipse(cx, b.y + b.h - 2, b.w * 0.8, 6);
      break;
    }
    case 20: {
      // MENDING: small plus marks and motes drifting up the body.
      for (let i = 0; i < 5; i++) {
        const u = reduced ? 0.3 + i * 0.1 : (t * 0.011 + i / 5) % 1;
        const x = b.x + b.w * (0.15 + hash01(i, id + 3) * 0.7);
        const y = b.y + b.h * (0.95 - u * 0.85);
        const al = Math.sin(u * Math.PI) * a;
        softStroke(pair, toPts([x - 4, y, x + 4, y]), false, color, 0.9 * al, 0.35);
        softStroke(pair, toPts([x, y - 4, x, y + 4]), false, color, 0.9 * al, 0.35);
      }
      paintEmbers(glow, embers(cx, cy + b.h * 0.2, b.w * 0.45, t, reduced, 6, id + 200), color, 0.5 * a);
      break;
    }
    case 17: {
      // WOUND: a diagonal bleed slash across the torso with a drip below it; the slash throbs.
      const th = 0.7 + (reduced ? 0.15 : 0.2 * Math.sin(t * 0.15));
      const x0 = cx - b.w * 0.3;
      const y0 = cy - b.h * 0.25;
      const x1 = cx + b.w * 0.3;
      const y1 = cy + b.h * 0.15;
      softStroke(pair, toPts([x0, y0, x1, y1]), false, color, th * a, 0.6);
      softStroke(pair, toPts([x0 + 7, y0 - 5, x1 + 7, y1 - 5]), false, color, 0.5 * a, 0.35);
      const d = reduced ? 0.5 : (t * 0.014) % 1;
      glow.fillStyle(color, (1 - d) * 0.8 * a).fillCircle(cx + b.w * 0.1, y1 + d * b.h * 0.35, 2);
      break;
    }
    case 16: {
      // THORNS: short spikes bristling from the body outline, breathing outwards.
      const n = 10;
      const s = 1 + (reduced ? 0 : Math.sin(t * 0.1) * 0.12);
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + hash01(i, id) * 0.2;
        const px = Math.cos(ang);
        const py = Math.sin(ang) * 0.9;
        const r0 = b.w * 0.42;
        const r1 = b.w * (0.58 + hash01(i, id + 1) * 0.1) * s;
        softFill(gfx, [cx + px * r0 - py * 3, cy + py * r0 + px * 3, cx + px * r1, cy + py * r1, cx + px * r0 + py * 3, cy + py * r0 - px * 3], color, 4 * a);
      }
      break;
    }
    case 14: {
      // WARD (hidden CC diminishing returns): a flat double seal ring at the feet with six slow-turning ticks; steady, no sparks.
      const fy = b.y + b.h * 0.92;
      softStroke(pair, toPts(ring(cx, fy, b.w * 0.55, b.h * 0.08)), true, color, 0.9 * a, 1.1);
      softStroke(pair, toPts(ring(cx, fy, b.w * 0.4, b.h * 0.055)), true, color, 0.65 * a, 0.8);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + t * 0.02;
        glow.fillStyle(color, 0.95 * a).fillCircle(cx + Math.cos(ang) * b.w * 0.55, fy + Math.sin(ang) * b.h * 0.08, 2.8);
      }
      break;
    }
    case 15: {
      // KINDLED (hidden Ember prime, caster side): one spark orbiting the chest on a faint ring until the prime is spent.
      const ang = t * 0.12;
      softStroke(pair, toPts(ring(cx, cy, b.w * 0.3, b.h * 0.15)), true, color, 0.35 * a, 0.35);
      const sx = cx + Math.cos(ang) * b.w * 0.3;
      const sy = cy + Math.sin(ang) * b.h * 0.15;
      glow.fillStyle(color, 0.35 * a).fillCircle(sx, sy, 5);
      glow.fillStyle(color, 0.9 * a).fillCircle(sx, sy, 2.2);
      break;
    }
    case 8: {
      // GUARD, stronger: a second inner shell and bright plate corners over the base hex (drawn in status-fx-view).
      const pts = ring(cx, cy, b.w * 0.5, b.h * 0.46, 6, Math.PI / 6);
      softStroke(pair, toPts(pts), true, color, 0.9 * a, 0.9);
      for (let i = 0; i < 6; i++) glow.fillStyle(color, 0.7 * a).fillCircle(pts[i * 2] ?? 0, pts[i * 2 + 1] ?? 0, 2.4);
      break;
    }
    default:
      break;
  }
}

function ring(cx: number, cy: number, rx: number, ry: number, n = 16, rot = 0): number[] {
  const o: number[] = [];
  for (let i = 0; i < n; i++) o.push(cx + Math.cos((i / n) * Math.PI * 2 + rot) * rx, cy + Math.sin((i / n) * Math.PI * 2 + rot) * ry);
  return o;
}
