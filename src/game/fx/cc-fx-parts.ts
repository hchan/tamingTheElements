import type { Box } from '../views/hero-scale';
import { tri } from '../views/pose-anim';
import { hash01, mute } from './grim-fx';
import type { IdleTier } from './idle-aura';
import { releaseTicks, type CcKindOrNone, type CcRelease } from './cc-fx-look';

// ---- overlay parts -------------------------------------------------------------------------------------------------

export const CC_LINE_STRIDE = 6; // x1, y1, x2, y2, alpha, kind
export const CcLineKind = { gyre: 0, strand: 1, scuff: 2 } as const;
interface CcTierCaps {
  readonly parts: number;
  readonly segs: number;
}
/**
 * Per hero; four heroes at the full tier stay under MAX_CC_PARTS_TOTAL and MAX_CC_SEGS_TOTAL. Wall puffs (10 parts each)
 * share the parts total; they are Arcade only, where one hero a side is on stage.
 */
export const CC_TIER_CAPS: Readonly<Record<IdleTier, CcTierCaps>> = {
  full: { parts: 24, segs: 40 },
  phone: { parts: 12, segs: 20 },
  min: { parts: 4, segs: 0 },
};
export const MAX_CC_PARTS_TOTAL = 96;
export const MAX_CC_SEGS_TOTAL = 160;

export interface CcPart {
  x: number;
  y: number;
  size: number;
  alpha: number;
  rot: number;
  frame: string;
  color: number;
  front: boolean;
  /** Drawn behind the hero (the far half of an orbit). */
  behind: boolean;
}
export interface CcOut {
  readonly parts: CcPart[];
  readonly lines: Float32Array;
  nParts: number;
  nSegs: number;
}
export function makeCcOut(maxParts = CC_TIER_CAPS.full.parts, maxSegs = CC_TIER_CAPS.full.segs): CcOut {
  const parts: CcPart[] = [];
  for (let i = 0; i < maxParts; i++) parts.push({ x: 0, y: 0, size: 0, alpha: 0, rot: 0, frame: '', color: 0, front: false, behind: false });
  return { parts, lines: new Float32Array(maxSegs * CC_LINE_STRIDE), nParts: 0, nSegs: 0 };
}

/** Sine-like (starts at 0) and cosine-like triangle waves in -1..1 for a phase in cycles. */
const wave = (t: number): number => tri(t + 0.25) * 2 - 1;
/** Round wave: the triangle wave through a cubic smoothstep-like curve (max error ~1.5% of a sine, no trig). */
const soft = (w: number): number => w * (1.5 - 0.5 * w * w);
const round = (t: number): number => soft(wave(t));

const MOTE_COLOR = mute(0xf0c850, 0.85, 1);
const CHIP_COLOR = mute(0xa89a82);
const MUCK_COLOR = mute(0x4a4638, 0.5, 0.8);
const GYRE_COLOR = mute(0x9ab0b8);
const FROST_COLOR = mute(0xb4d4de, 0.8, 1);
const DOWN_COLOR = mute(0xe0cc9a, 0.9, 1);
const SILENCE_COLOR = mute(0xc8b0e8, 0.9, 1);
const DAZE_COLOR = mute(0xffe070, 1, 1);
/** Dark twin drawn first under each dazed mote so it keeps an outline against light arena floors. */
const DAZE_RIM = 0x2a1c0c;

function addPart(out: CcOut, cap: number, x: number, y: number, size: number, alpha: number, rot: number, frame: string, color: number, front: boolean, behind = false): void {
  if (out.nParts >= cap || out.nParts >= out.parts.length) return;
  const p = out.parts[out.nParts++] as CcPart;
  p.x = x; p.y = y; p.size = size; p.alpha = alpha; p.rot = rot; p.frame = frame; p.color = color; p.front = front; p.behind = behind;
}
/**
 * `n` parts on a tilted ellipse round (cx, cy), `t` turns in. The near half (lower on screen) is bigger, brighter and in front;
 * the far half is higher, smaller, dimmer and drawn behind the hero. Wave phases `(i + 0.5) / n` keep both halves populated.
 */
export function addOrbit(out: CcOut, cap: number, cx: number, cy: number, rx: number, ry: number, tilt: number, n: number, t: number,
  size: number, alpha: number, frame: string, color: number): void {
  for (let i = 0; i < n; i++) {
    const u = t + (i + 0.5) / n;
    const s = soft(wave(u));
    const c = soft(wave(u + 0.25));
    const near = (s + 1) / 2;
    addPart(out, cap, cx + rx * c, cy + ry * s + tilt * c, size * (0.85 + 0.25 * near), alpha * (0.65 + 0.35 * near), 0, frame, color, s > 0, s <= 0);
  }
}
function addSeg(out: CcOut, cap: number, x1: number, y1: number, x2: number, y2: number, alpha: number, kind: number): void {
  if (out.nSegs >= cap || (out.nSegs + 1) * CC_LINE_STRIDE > out.lines.length) return;
  const o = out.nSegs++ * CC_LINE_STRIDE;
  const l = out.lines;
  l[o] = x1; l[o + 1] = y1; l[o + 2] = x2; l[o + 3] = y2; l[o + 4] = alpha; l[o + 5] = kind;
}
/** A closed rounded band round the body as `n` segments (triangle-wave ellipse, no trig), turned by `turn` cycles. */
function addBand(out: CcOut, cap: number, cx: number, cy: number, rx: number, ry: number, turn: number, tilt: number, n: number, alpha: number, kind: number): void {
  let px = cx + rx * round(turn + 0.25);
  let py = cy + ry * round(turn) + tilt * round(turn + 0.25);
  for (let i = 1; i <= n; i++) {
    const u = turn + i / n;
    const x = cx + rx * round(u + 0.25);
    const y = cy + ry * round(u) + tilt * round(u + 0.25);
    addSeg(out, cap, px, py, x, y, alpha, kind);
    px = x;
    py = y;
  }
}

/**
 * Overlay parts of the hold of `kind` round `b`, `ageTicks` after it began with `leftTicks` of its timer left. Writes into
 * `out` (reset first) and returns the part count; `out.nSegs` is the line segment count. `salt` scatters (hash01); `tier`
 * halves the caps on phones. Reduced motion freezes the age: the same parts, still. `side` (+1 thrown right, -1 left) and
 * `lift` (-1 up, +1 down, 0 sideways) say which way a flung hero goes, so its speed lines trail behind.
 */
export function ccParts(kind: CcKindOrNone, b: Box, ageTicks: number, leftTicks: number, reduced: boolean, tier: IdleTier, salt: number, out: CcOut,
  side = 1, lift = 0): number {
  out.nParts = 0;
  out.nSegs = 0;
  if (kind === 'none') return 0;
  const caps = CC_TIER_CAPS[tier];
  const t = reduced ? 0 : ageTicks;
  const cx = b.x + b.w / 2;
  const headY = b.y + b.h * 0.12;
  const feetY = b.y + b.h;
  const sz = Math.max(6, b.w * 0.18);
  switch (kind) {
    case 'reel':
      if (ageTicks + leftTicks >= 30) { // spike (36), guard break, Tornado, Ice Blast; not a 12-26 tick flinch (v117)
        addOrbit(out, caps.parts, cx, headY - b.h * 0.06, b.w * 0.5, b.h * 0.08, b.h * 0.02, 4, t / 60, sz * 1.3, 1, 'mote', MOTE_COLOR);
        // A halo band under the stars: a ring shape over the head that reads in a still (not colour alone).
        addBand(out, caps.segs, cx, headY - b.h * 0.06, b.w * 0.4, b.h * 0.06, reduced ? 0 : t / 90, b.h * 0.02, 12, 0.75, CcLineKind.gyre);
      }
      break;
    case 'stagger':
      for (let i = 0; i < 2; i++) {
        const u = reduced ? 0.3 + i * 0.3 : ((t * 0.6 + i * 20) % 40) / 40;
        addPart(out, caps.parts, cx + (i ? 1 : -1) * b.w * (0.18 + hash01(i, salt) * 0.1), headY + u * b.h * 0.55, sz * 0.7, 0.75 * (1 - u * 0.7), (i ? 1 : -1) * (0.4 + u), 'chip', CHIP_COLOR, true);
      }
      break;
    case 'gust': {
      const n = reduced ? 1 : 2;
      for (let i = 0; i < n; i++) {
        addBand(out, caps.segs, cx, b.y + b.h * (0.35 + 0.3 * i), b.w * (0.55 - 0.08 * i), b.h * 0.07, reduced ? 0 : t / 60 + i * 0.5, b.h * 0.03 * (i ? -1 : 1), 12, 0.6, CcLineKind.gyre);
      }
      break;
    }
    case 'mired': {
      // Sagging drips at the head: three globs hang from the head line (static in reduced motion), so the victim reads as mired in a still.
      for (let i = 0; i < 3; i++) {
        const u = reduced ? 0.3 : ((t * 0.4 + i * 13) % 40) / 40;
        addPart(out, caps.parts, cx + (i - 1) * b.w * 0.26, headY + b.h * 0.02 + u * b.h * 0.08, sz * 1.1, 0.9 * (1 - u * 0.4), 0, 'glob', MUCK_COLOR, true);
      }
      for (let i = 0; i < 4; i++) {
        addPart(out, caps.parts, cx + (hash01(i, salt) - 0.5) * b.w * 0.9, feetY - b.h * 0.02 - hash01(i + 9, salt) * b.h * 0.04, sz * (0.7 + hash01(i + 4, salt) * 0.5), 0.7, 0, 'muck', MUCK_COLOR, false);
      }
      if (!reduced) {
        for (let i = 0; i < 2; i++) {
          const x = cx + (i ? 1 : -1) * b.w * 0.18;
          const stretch = 0.12 + 0.12 * tri(t / 30 + i * 0.5);
          addSeg(out, caps.segs, x, feetY, x + (i ? 1 : -1) * b.w * 0.05, feetY - b.h * stretch, 0.6, CcLineKind.strand);
        }
      }
      break;
    }
    case 'iced': {
      // Frost crust: chips crusted over shoulders, hips and feet, plus a frozen band round the body. Static (it is frozen).
      for (let i = 0; i < 8; i++) {
        const side = i & 1 ? 1 : -1;
        addPart(out, caps.parts, cx + side * b.w * (0.22 + hash01(i, salt) * 0.16), b.y + b.h * (0.25 + (i >> 1) * 0.2 + hash01(i + 5, salt) * 0.05), sz * (0.9 + hash01(i + 2, salt) * 0.5), 0.8, side * (0.3 + hash01(i, salt)), 'chip', FROST_COLOR, true);
      }
      addBand(out, caps.segs, cx, b.y + b.h * 0.5, b.w * 0.5, b.h * 0.5, 0, 0, 16, 0.55, CcLineKind.gyre);
      break;
    }
    case 'downed': {
      // Ground impact: a wide ring round the fallen body, a star burst of scuff rays, chunky dust and chip stars. Settles; still when reduced.
      const gy = feetY - b.h * 0.03;
      const grow = reduced ? 1 : Math.min(1, 0.7 + t / 40);
      addBand(out, caps.segs, cx, gy, b.w * 0.8 * grow, b.h * 0.07 * grow, 0, 0, 16, 0.9, CcLineKind.gyre);
      addBand(out, caps.segs, cx, gy, b.w * 0.5 * grow, b.h * 0.045 * grow, 0, 0, 12, 0.7, CcLineKind.gyre);
      for (let i = 0; i < 8; i++) { // star burst: eight rays out of the impact point, flat to the floor (x wider than y)
        const dx = wave(i / 8 + 0.25);
        const dy = wave(i / 8);
        addSeg(out, caps.segs, cx + dx * b.w * 0.2, gy + dy * b.h * 0.025, cx + dx * b.w * 0.95, gy + dy * b.h * 0.1, 0.85, CcLineKind.scuff);
      }
      for (let i = 0; i < 3; i++) {
        const u = reduced ? 0.4 : ((t * 0.5 + i * 12) % 36) / 36;
        addPart(out, caps.parts, cx + (i - 1) * b.w * 0.4, feetY - b.h * (0.05 + u * 0.08), sz * 1.6, 0.75 * (1 - u * 0.5), 0, 'puff', CHIP_COLOR, true);
      }
      for (let i = 0; i < 4; i++) {
        addPart(out, caps.parts, cx + (i - 1.5) * b.w * 0.3, feetY - b.h * (0.12 + (i & 1) * 0.06), sz * 1.2, 0.95, i * 0.5, 'chip', DOWN_COLOR, true);
      }
      break;
    }
    case 'silenced': {
      // A bold crossed-out seal over the head: a glowing disc, a double ring and a double slash read as "no voice" in a still; the hero keeps moving.
      const hy = headY;
      const r = b.w * 0.3;
      addPart(out, caps.parts, cx, hy, r * 2.6, 0.7, 0, 'mote', SILENCE_COLOR, true);
      addBand(out, caps.segs, cx, hy, r, r, 0, 0, 16, 1, CcLineKind.gyre);
      addBand(out, caps.segs, cx, hy, r * 0.82, r * 0.82, 0, 0, 16, 0.8, CcLineKind.gyre);
      for (let i = -1; i <= 1; i += 2) {
        addSeg(out, caps.segs, cx - r * 0.75, hy + r * 0.75 + i * 2, cx + r * 0.75, hy - r * 0.75 + i * 2, 1, CcLineKind.scuff);
      }
      addSeg(out, caps.segs, cx - r * 0.75, hy + r * 0.75, cx + r * 0.75, hy - r * 0.75, 1, CcLineKind.gyre);
      break;
    }
    case 'dazed':
      // Motes orbit the body (the ring on the feet stays); a reduced-motion hero keeps them parked.
      addOrbit(out, caps.parts, cx, b.y + b.h * 0.45, b.w * 0.55, b.h * 0.07, b.h * 0.02, 3, t / 70, sz * 1.75, 0.85, 'mote', DAZE_RIM);
      addOrbit(out, caps.parts, cx, b.y + b.h * 0.45, b.w * 0.55, b.h * 0.07, b.h * 0.02, 3, t / 70, sz * 1.15, 1, 'mote', DAZE_COLOR);
      break;
    case 'flung': {
      for (let i = 0; i < 4; i++) {
        const a = reduced ? 0.4 : ((t + i * 4) % 15) / 15;
        if (lift === 0) {
          const y = feetY - b.h * (0.04 + i * 0.05);
          addSeg(out, caps.segs, cx - side * (b.w * 0.2 - i * b.w * 0.02), y, cx - side * b.w * (0.5 + 0.2 * a), y, 0.55 * (1 - a), CcLineKind.scuff);
        } else { // thrown up: lines under the feet; thrown down: over the head
          const x = cx + (i - 1.5) * b.w * 0.14;
          const edge = lift < 0 ? feetY : b.y;
          addSeg(out, caps.segs, x, edge + lift * b.h * 0.04, x, edge - lift * b.h * (0.14 + 0.1 * a), 0.55 * (1 - a), CcLineKind.scuff);
        }
      }
      break;
    }
    default:
      break;
  }
  return out.nParts;
}

/** Overlay of a release beat (appends to `out`): mired globs drop and fade, a gust band flies off. */
export function ccReleaseParts(release: CcRelease, b: Box, ageTicks: number, reduced: boolean, tier: IdleTier, salt: number, out: CcOut): number {
  const len = releaseTicks(release, reduced);
  if (release === 'none' || ageTicks < 0 || ageTicks >= len) return out.nParts;
  const caps = CC_TIER_CAPS[tier];
  const u = ageTicks / len;
  const cx = b.x + b.w / 2;
  const feetY = b.y + b.h;
  if (release === 'glob') {
    for (let i = 0; i < 2; i++) {
      addPart(out, caps.parts, cx + (i ? 1 : -1) * b.w * (0.15 + hash01(i, salt) * 0.1), feetY - b.h * 0.1 + (reduced ? 0 : u * b.h * 0.1), Math.max(6, b.w * 0.14), 0.7 * (1 - u), 0, 'glob', MUCK_COLOR, false);
    }
  } else if (release === 'crack') {
    // Frost shards burst outward from the body. Near ones (s > 0) fall down the screen, grow and draw in front; far ones rise, shrink and draw behind (as addOrbit).
    const sz = Math.max(6, b.w * 0.18);
    const cy = b.y + b.h * 0.5;
    for (let i = 0; i < 6; i++) {
      const ph = (i + 0.5) / 6 + hash01(i, salt) * 0.04; // stays in the same half: 3 near, 3 far
      const s = soft(wave(ph));
      const c = soft(wave(ph + 0.25));
      const r = reduced ? 0.35 : 0.2 + u * 0.8; // reduced motion: fade where they are
      const rise = reduced ? 0 : u * b.h * 0.12 * (s > 0 ? 1 : -1);
      const grow = reduced ? 1 : s > 0 ? 1 + 0.5 * u : 1 - 0.4 * u;
      addPart(out, caps.parts, cx + c * b.w * 0.6 * r, cy + s * b.h * 0.4 * r + rise, sz * (0.8 + hash01(i + 3, salt) * 0.4) * grow, 0.9 * (1 - u), c * 0.8 + i, 'chip', FROST_COLOR, s > 0, s <= 0);
    }
  } else if (release === 'unwind' && !reduced) {
    addBand(out, caps.segs, cx, b.y + b.h * (0.35 - 0.2 * u), b.w * (0.55 + 0.5 * u), b.h * 0.07, 0.25 + u, 0, 12, 0.6 * (1 - u), CcLineKind.gyre);
  }
  return out.nParts;
}

export { GYRE_COLOR as CC_GYRE_COLOR };
