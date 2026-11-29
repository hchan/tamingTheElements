import type { Box } from '../views/hero-scale';
import { tri } from '../views/pose-anim';
import type { IdleElement, IdleLook } from '../platform/idle-look';
import { hash01 } from './grim-fx';
import {
  LineKind, LINE_STRIDE, TIER_CAPS, HIGH_CONTRAST_PARTS, INNER_ALPHA_MAX, CROWN_ALPHA_MAX, BOX_MARGIN, wallFade,
  COL, EMBER, ASH, SMOKE, SEAM, DUST, EARTH_DUST, LEAF, FROST, DIRS, clamp, sstep, life, env, put, count,
} from './idle-aura-look';
import type { IdleCtx, IdlePart, PartCtx } from './idle-aura-look';

/** Fire particles: smoke, seams, embers, ash. */
function fireParts(look: IdleLook, b: Box, c: IdleCtx, out: IdlePart[], start: number, g: PartCtx): number {
  const { cap, inten, t, sc, front, s, cx } = g;
  const fx = (f: number): number => b.x + (c.face > 0 ? f : 1 - f) * b.w;
  let i = start;
  const crown = look.signature === 'emberCrown';
  if (look.signature === 'smokeBreath') {
    const mouth = look.mouth ?? [0.8, 0.3];
    const n = count(2, c, b, 1);
    for (let k = 0; k < n; k++) {
      const l = c.reduced ? 0.4 : ((t / 110 + k / n) % 1);
      i = put(out, i, cap, fx(mouth[0]) - c.face * l * 0.25 * b.w, b.y + mouth[1] * b.h - l * 0.5 * b.h, (4 + l * 8) * sc, 0.34 * env(l) * inten, 0, 'smoke', SMOKE, false, false);
    }
  }
  if (look.signature === 'moltenSeams') {
    const n = count(4, c, b, 3);
    for (let k = 0; k < n; k++) {
      const a = 0.3 * (c.reduced ? 0.8 : 0.5 + 0.5 * tri(t / 120 + hash01(k, s + 20))) * inten;
      i = put(out, i, cap, b.x + (0.25 + 0.5 * hash01(k, s + 21)) * b.w, b.y + (0.3 + 0.5 * hash01(k, s + 22)) * b.h, 3 * sc + 1, a, 0, 'ember', SEAM, true, front);
    }
  }
  const nE = count(6, c, b, 3);
  for (let k = 0; k < nE; k++) {
    const l = life(k, s, t, 80, 140, c.reduced);
    const rise = (0.3 + 0.2 * hash01(k, s + 30)) * b.h;
    const x0 = crown ? cx + (hash01(k, s + 31) - 0.5) * b.w * 0.5 : b.x + (0.15 + 0.7 * hash01(k, s + 31)) * b.w;
    const y0 = crown ? b.y + 0.12 * b.h : b.y + 0.35 * b.h;
    const drift = c.reduced ? 0 : (tri(t / 60 + hash01(k, s + 32)) - 0.5) * 0.1 * b.w;
    i = put(out, i, cap, x0 + drift, y0 - l * rise, (2 + 3 * hash01(k, s + 33)) * sc + 1, 0.6 * env(l) * inten, 0, 'ember', EMBER, true, front);
  }
  const nA = count(look.signature === 'moltenSeams' ? 3 : 2, c, b, 1);
  for (let k = 0; k < nA; k++) {
    const l = life(k, s + 40, t, 110, 170, c.reduced);
    i = put(out, i, cap, b.x + (0.2 + 0.6 * hash01(k, s + 41)) * b.w, b.y + (0.35 + 0.45 * l) * b.h, 2 * sc + 1, 0.4 * env(l) * inten, 0, 'ash', ASH, false, false);
  }
  if (look.signature !== 'smokeBreath') {
    const l = c.reduced ? 0.4 : ((t / 150 + hash01(0, s + 50)) % 1);
    i = put(out, i, cap, cx - c.face * l * 0.2 * b.w, b.y + 0.2 * b.h - l * 0.4 * b.h, (4 + l * 6) * sc, 0.26 * env(l) * inten, 0, 'smoke', SMOKE, false, false);
  }
  return i;
}

/** Air particles: edge sparks, base dust, haze. */
function airParts(look: IdleLook, b: Box, c: IdleCtx, out: IdlePart[], start: number, g: PartCtx): number {
  const { cap, inten, t, sc, front, s, cx, by } = g;
  let i = start;
  const nS = count(4, c, b, 3);
  for (let k = 0; k < nS; k++) {
    const left = hash01(k, s + 60) < 0.5;
    const on = c.reduced ? 0.35 : tri(t / (25 + 10 * hash01(k, s + 61)) + hash01(k, s + 62)) > 0.5 ? 0.5 : 0.12;
    i = put(out, i, cap, b.x + (left ? 0.02 : 0.98) * b.w + (hash01(k, s + 63) - 0.5) * 0.08 * b.w, b.y + (0.3 + 0.55 * hash01(k, s + 64)) * b.h, 2 * sc + 1, on * inten, 0, 'spark', COL.air, true, front);
  }
  if (!c.noGround && look.signature === 'baseDust') {
    const n = count(2, c, b, 1);
    for (let k = 0; k < n; k++) {
      const l = life(k, s + 65, t, 80, 110, c.reduced);
      i = put(out, i, cap, cx + (k === 0 ? -1 : 1) * (0.15 + 0.3 * l) * b.w, by - 2 - l * 0.12 * b.h, (4 + l * 8) * sc, 0.3 * env(l) * inten, 0, 'kick', DUST, false, false);
    }
  }
  if (!c.highContrast) i = put(out, i, cap, cx, b.y + 0.55 * b.h, b.w * 1.2, 0.07 * inten, 0, 'haze', COL.air, true, false);
  return i;
}

/** Earth particles: grit, leaves, pebbles, dust. */
function earthParts(look: IdleLook, b: Box, c: IdleCtx, out: IdlePart[], start: number, g: PartCtx): number {
  const { cap, inten, t, sc, front, s, cx, by } = g;
  let i = start;
  const nG = count(5, c, b, 3);
  for (let k = 0; k < nG; k++) {
    const l = life(k, s, t, 60, 100, c.reduced);
    const side = hash01(k, s + 70) < 0.5 ? 0.12 : 0.88;
    i = put(out, i, cap, b.x + side * b.w + (hash01(k, s + 71) - 0.5) * 0.1 * b.w, b.y + (0.3 + 0.7 * l) * b.h, 2 * sc + 1, 0.5 * env(l) * inten, 0, 'grit', EARTH_DUST, false, front);
  }
  if (look.signature === 'fallingLeaves') {
    const n = count(3, c, b, 2);
    for (let k = 0; k < n; k++) {
      const l = life(k, s + 72, t, 130, 190, c.reduced);
      const sway = (tri(l * 3 + hash01(k, s + 73)) - 0.5) * 0.3 * b.w;
      i = put(out, i, cap, b.x + (0.2 + 0.6 * hash01(k, s + 74)) * b.w + sway, b.y + (0.1 + 0.9 * l) * b.h, 4 * sc + 1, 0.6 * env(l) * inten, c.reduced ? 0.4 : sway * 0.05, 'leaf', LEAF, false, front);
    }
  }
  if (look.signature === 'hoverPebbles') {
    const n = count(3, c, b, 3);
    for (let k = 0; k < n; k++) {
      const bob = c.reduced ? 0 : (tri(t / 90 + hash01(k, s + 75)) - 0.5) * 3;
      i = put(out, i, cap, b.x + (k % 2 === 0 ? -0.08 : 1.08) * b.w, b.y + (0.35 + 0.3 * hash01(k, s + 76)) * b.h + bob, 3 * sc + 2, 0.55 * inten, 0, 'pebble', EARTH_DUST, false, front);
    }
  } else if (!c.noGround) {
    const n = count(2, c, b, 2);
    for (let k = 0; k < n; k++) {
      const hop = c.reduced ? 0 : tri(t / 140 + hash01(k, s + 77)) * 1.5;
      i = put(out, i, cap, cx + (hash01(k, s + 78) - 0.5) * 0.9 * b.w, by - 2 - hop, 3 * sc + 2, 0.55 * inten, 0, 'pebble', EARTH_DUST, false, false);
    }
  }
  if (!c.noGround && (look.signature === 'rubbleGlow' || look.signature === 'baseDust')) {
    // Two puffs half a cycle apart, each 1.5x the old size.
    for (let k = 0; k < 2; k++) {
      const lk = c.reduced ? 0.5 : ((t + k * 60) % 120) / 120;
      if (lk < 0.35) i = put(out, i, cap, cx + (k === 0 ? -0.18 : 0.18) * b.w, by - 3, (9 + lk * 45) * sc, 0.3 * (1 - lk / 0.35) * inten, 0, 'dust', EARTH_DUST, false, false);
    }
  }
  return i;
}

/** Water particles: drops, bubbles, mist, puddle. */
function waterParts(look: IdleLook, b: Box, c: IdleCtx, out: IdlePart[], start: number, g: PartCtx): number {
  const { cap, inten, t, sc, front, s, cx, by } = g;
  const fx = (f: number): number => b.x + (c.face > 0 ? f : 1 - f) * b.w;
  let i = start;
  const nD = count(4, c, b, 2);
  for (let k = 0; k < nD; k++) {
    const l = life(k, s, t, 75, 125, c.reduced);
    const x = b.x + (0.15 + 0.7 * hash01(k, s + 80)) * b.w;
    const hem = look.signature === 'icicleDrips' ? 0.9 : 0.55;
    i = put(out, i, cap, x, b.y + (hem - 0.15 + l * (1 - hem + 0.15)) * b.h, 2 * sc + 1, 0.5 * env(l) * inten, 0, 'drop', COL.water, false, front);
    if (k < 2 && !c.noGround && !c.reduced && l > 0.9) {
      const r = (l - 0.9) * 10;
      i = put(out, i, cap, x, by - 2, 0.35 * b.w * r, 0.3 * (1 - r) * inten, 0, 'ripple', COL.water, false, false);
    }
  }
  if (look.signature === 'slimeBubbles') {
    const n = count(3, c, b, 2);
    for (let k = 0; k < n; k++) {
      const l = life(k, s + 81, t, 90, 140, c.reduced);
      i = put(out, i, cap, cx + (hash01(k, s + 82) - 0.5) * 0.5 * b.w, by - l * 0.7 * b.h, (3 + 2 * hash01(k, s + 83)) * sc + 1, 0.4 * env(l) * inten, 0, 'bubble', COL.water, false, front);
    }
  }
  if (look.signature === 'frostBreath' && !c.highContrast) {
    const mouth = look.mouth ?? [0.8, 0.3];
    const l = c.reduced ? 0.4 : ((t / 120) % 1);
    i = put(out, i, cap, fx(mouth[0]) + c.face * l * 0.4 * b.w, b.y + mouth[1] * b.h - l * 0.1 * b.h, (4 + l * 10) * sc, 0.28 * env(l) * inten, 0, 'mist', FROST, false, false);
  }
  if (!c.noGround) i = put(out, i, cap, cx, by - 2, b.w * 0.9, (0.12 + (c.reduced ? 0 : 0.06 * tri(t / 90))) * inten, 0, 'puddle', COL.water, false, false);
  return i;
}

/** Void particles: inward diamonds and a glint. */
function voidParts(look: IdleLook, b: Box, c: IdleCtx, out: IdlePart[], start: number, g: PartCtx): number {
  const { cap, inten, t, sc, front, s, cx } = g;
  let i = start;
  const nM = count(5, c, b, 3);
  const rad = b.w * 0.9;
  for (let k = 0; k < nM; k++) {
    const l = life(k, s, t, 100, 160, c.reduced);
    const d = Math.floor(hash01(k, s + 90) * 8) * 2;
    const dx = DIRS[d] ?? 1;
    const dy = DIRS[d + 1] ?? 0;
    const r = (1 - l) * rad;
    const swirl = l * (1 - l) * rad * 0.6;
    i = put(out, i, cap, cx + dx * r - dy * swirl, b.y + 0.5 * b.h + dy * r * 0.8 + dx * swirl * 0.8, (2 + 2 * hash01(k, s + 91)) * sc + 1, 0.5 * env(l) * inten, 0, 'diamond', COL.void, true, front);
  }
  i = put(out, i, cap, cx, b.y + 0.15 * b.h, 5 * sc + 2, (c.reduced ? 0.3 : 0.5 * tri(t / 150)) * inten, 0, 'glint', COL.void, true, false);
  return i;
}

/**
 * Fills `out[start...]` with this hero's particles and returns how many it wrote (0 for no element or no intensity).
 * Positions stay within the box grown by 25 percent, the inner 70 percent carries at most 0.35 summed alpha and the head
 * zone only the fire crown (at most 0.3), so the hero's face and hit box stay readable.
 */
export function idleParts(look: IdleLook, b: Box, c: IdleCtx, out: IdlePart[], start: number): number {
  if (look.element === 'none' || look.amount <= 0) return 0;
  const el = look.element;
  const caps = TIER_CAPS[c.tier];
  const cap = start + (c.highContrast ? Math.min(caps.parts, HIGH_CONTRAST_PARTS) : caps.parts);
  const inten = look.amount * (0.6 + 0.4 * clamp(c.stand, 0, 1)) * c.dim;
  const t = c.reduced ? 0 : c.age;
  const sc = clamp(b.h / 90, 0.5, 1.6);
  const front = c.tier === 'full';
  const s = c.salt;
  const cx = b.x + b.w / 2;
  const by = b.y + b.h;
  const g: PartCtx = { cap, inten, t, sc, front, s, cx, by };
  const i = el === 'fire' ? fireParts(look, b, c, out, start, g) : el === 'air' ? airParts(look, b, c, out, start, g)
    : el === 'earth' ? earthParts(look, b, c, out, start, g) : el === 'water' ? waterParts(look, b, c, out, start, g) : voidParts(look, b, c, out, start, g);
  return finish(b, el, out, start, i, c.wallY);
}

/** Final pass: keep parts near the box, soften the head zone and cap the alpha over the inner 70 percent. */
function finish(b: Box, el: IdleElement, out: IdlePart[], start: number, end: number, wallY: number): number {
  const x0 = b.x - BOX_MARGIN * b.w;
  const x1 = b.x + (1 + BOX_MARGIN) * b.w;
  const y0 = b.y - BOX_MARGIN * b.h;
  const y1 = b.y + (1 + BOX_MARGIN) * b.h;
  const top = b.y + 0.2 * b.h;
  let inner = 0;
  for (let i = start; i < end; i++) {
    const p = out[i];
    if (!p) continue;
    p.x = clamp(p.x, x0, x1);
    p.y = clamp(p.y, y0, y1);
    const u = sstep(top, top + 0.1 * b.h, p.y);
    if (p.y < top + 0.1 * b.h) p.alpha *= el === 'fire' ? Math.min(1, (CROWN_ALPHA_MAX + (1 - CROWN_ALPHA_MAX) * u) / Math.max(p.alpha, 1e-6)) : u;
    if (p.x >= b.x + 0.15 * b.w && p.x <= b.x + 0.85 * b.w && p.y >= b.y + 0.15 * b.h && p.y <= b.y + 0.85 * b.h) inner += p.alpha;
  }
  if (inner > INNER_ALPHA_MAX) {
    const f = INNER_ALPHA_MAX / inner;
    for (let i = start; i < end; i++) {
      const p = out[i];
      if (p && p.x >= b.x + 0.15 * b.w && p.x <= b.x + 0.85 * b.w && p.y >= b.y + 0.15 * b.h && p.y <= b.y + 0.85 * b.h) p.alpha *= f;
    }
  }
  if (Number.isFinite(wallY)) {
    for (let i = start; i < end; i++) {
      const p = out[i];
      if (p) p.alpha *= wallFade(p.y, wallY);
    }
  }
  return end - start;
}

function seg(lines: Float32Array, n: number, cap: number, x1: number, y1: number, x2: number, y2: number, a: number, kind: number): number {
  if (n >= cap) return n;
  const o = n * LINE_STRIDE;
  lines[o] = x1;
  lines[o + 1] = y1;
  lines[o + 2] = x2;
  lines[o + 3] = y2;
  lines[o + 4] = a;
  lines[o + 5] = kind;
  return n + 1;
}

/**
 * Writes this hero's line shapes (licks, arcs, cracks, sheen, sonar ring) into `lines` from segment `start` and returns how
 * many segments it wrote. Alphas are final (intensity applied), strikes at most 0.55.
 */
export function idleLines(look: IdleLook, b: Box, c: IdleCtx, lines: Float32Array, start: number): number {
  if (look.element === 'none' || look.amount <= 0) return 0;
  const el = look.element;
  const caps = TIER_CAPS[c.tier];
  const room = Math.min(caps.segs, Math.floor(lines.length / LINE_STRIDE) - start);
  const cap = start + Math.max(0, room);
  const inten = look.amount * (0.6 + 0.4 * clamp(c.stand, 0, 1)) * c.dim;
  const t = c.reduced ? 0 : c.age;
  const s = c.salt;
  const cx = b.x + b.w / 2;
  const by = b.y + b.h;
  let n = start;

  if (el === 'fire') {
    const nL = count(4, c, b, 2);
    for (let k = 0; k < nL; k++) {
      const crown = k >= 2;
      const bx = b.x + (crown ? (k === 2 ? 0.4 : 0.6) : k === 0 ? 0.15 : 0.85) * b.w;
      const base = b.y + (crown ? 0.12 : 0.32) * b.h;
      const bw = b.w * 0.2;
      const flick = c.reduced ? 0.5 : tri(t / (18 + 7 * k) + hash01(k, s + 100));
      const th = (0.22 + 0.12 * flick) * b.h;
      const tx = bx + (c.reduced ? 0 : (tri(t / (30 + 5 * k) + hash01(k, s + 101)) - 0.5) * bw * 0.8);
      const a = (crown ? 0.28 : 0.4) * (0.7 + 0.3 * flick) * inten;
      n = seg(lines, n, cap, bx - bw / 2, base, tx, base - th, a, LineKind.lick);
      n = seg(lines, n, cap, tx, base - th, bx + bw / 2, base, a, LineKind.lick);
      n = seg(lines, n, cap, bx + bw / 2, base, bx - bw / 2, base, a * 0.6, LineKind.lick);
    }
  } else if (el === 'air') {
    if (!c.reduced && c.strike >= 0 && caps.bolts > 0) {
      const a = 0.5 * Math.min(1, inten) * (1 - c.strike / 6);
      const nB = Math.min(caps.bolts, hash01(c.strike, s + 110) < 0.5 ? 1 : 2);
      for (let k = 0; k < nB; k++) {
        const left = hash01(k, s + 111) < 0.5;
        let x = b.x + (left ? 0.03 : 0.97) * b.w;
        let y = b.y + (0.2 + 0.2 * hash01(k, s + 112)) * b.h;
        for (let j = 0; j < 6; j++) {
          const nx = b.x + (left ? 0.03 : 0.97) * b.w + (hash01(j, s + 113 + k * 31) - 0.5) * 0.16 * b.w;
          const ny = y + 0.09 * b.h;
          n = seg(lines, n, cap, x, y, nx, ny, a, LineKind.arc);
          x = nx;
          y = ny;
        }
        // One short branch off the middle of the bolt.
        n = seg(lines, n, cap, x, y, x + (left ? 0.1 : -0.1) * b.w, y + 0.05 * b.h, a * 0.7, LineKind.arc);
        n = seg(lines, n, cap, x + (left ? 0.1 : -0.1) * b.w, y + 0.05 * b.h, x + (left ? 0.15 : -0.15) * b.w, y + 0.12 * b.h, a * 0.5, LineKind.arc);
      }
    }
    if (look.signature === 'sonarPing' && !c.reduced) {
      const l = (t % 120) / 120;
      const r = l * 0.9 * b.w;
      for (let d = 0; d < 8; d++) {
        const e = (d + 1) % 8;
        n = seg(lines, n, cap, cx + (DIRS[d * 2] ?? 0) * r, b.y + 0.5 * b.h + (DIRS[d * 2 + 1] ?? 0) * r, cx + (DIRS[e * 2] ?? 0) * r, b.y + 0.5 * b.h + (DIRS[e * 2 + 1] ?? 0) * r, 0.3 * (1 - l) * inten, LineKind.sonar);
      }
    }
  } else if (el === 'earth') {
    if (!c.noGround) {
      const a = (c.reduced ? 0.3 : 0.18 + 0.2 * tri(t / 120)) * inten;
      let x = cx - 0.35 * b.w;
      let y = by - 3;
      for (let j = 0; j < 6; j++) {
        const nx = x + (0.12 * b.w) * (1 + hash01(j, s + 120) * 0.4);
        const ny = by - 3 + (hash01(j, s + 121) - 0.3) * 4;
        n = seg(lines, n, cap, x, y, nx, ny, a, LineKind.crack);
        // Three of the joints fork into a short branch that dips toward the floor.
        if (j % 2 === 1) {
          const dir = hash01(j, s + 122) < 0.5 ? -1 : 1;
          n = seg(lines, n, cap, nx, ny, nx + dir * 0.06 * b.w, ny + 2 + 3 * hash01(j, s + 123), a * 0.8, LineKind.crack);
        }
        x = nx;
        y = ny;
      }
    }
  }
  const out = n - start;
  // Keep every segment end near the box too (the same 25 percent margin as the parts).
  const x0 = b.x - BOX_MARGIN * b.w;
  const x1 = b.x + (1 + BOX_MARGIN) * b.w;
  const y0 = b.y - BOX_MARGIN * b.h;
  const y1 = b.y + (1 + BOX_MARGIN) * b.h;
  for (let k = start * LINE_STRIDE; k < n * LINE_STRIDE; k += LINE_STRIDE) {
    lines[k] = clamp(lines[k] ?? 0, x0, x1);
    lines[k + 1] = clamp(lines[k + 1] ?? 0, y0, y1);
    lines[k + 2] = clamp(lines[k + 2] ?? 0, x0, x1);
    lines[k + 3] = clamp(lines[k + 3] ?? 0, y0, y1);
    if (Number.isFinite(c.wallY)) lines[k + 4] = (lines[k + 4] ?? 0) * wallFade(Math.min(lines[k + 1] ?? 0, lines[k + 3] ?? 0), c.wallY);
  }
  return out;
}

export type { IdleTier } from './idle-aura-schedule';
export type { IdleCtx, IdlePart } from './idle-aura-look';
export {
  IDLE_SHAPES, IDLE_LINE_SHAPES, IDLE_FRAMES, LineKind, LINE_STRIDE, TIER_CAPS, MAX_PARTS_TOTAL, MAX_SEGS_TOTAL, HIGH_CONTRAST_PARTS, INNER_ALPHA_MAX, CROWN_ALPHA_MAX, BOX_MARGIN, makeParts, PARTS, LINES, makeCtx, wallFade,
} from './idle-aura-look';
export {
  STRIKE_MIN_GAP_TICKS, STRIKE_GLOBAL_MAX, STRIKE_GLOBAL_WINDOW_TICKS, strikePeriod, strikeAge, StrikeBudget, GOVERNOR_SLOW_MS, fxTier,
} from './idle-aura-schedule';
