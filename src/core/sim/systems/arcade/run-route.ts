import { dir8FromSigns } from '../../../math/dir8';
import { PATCH_MAX, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { rocksFor } from './terrain';

/**
 * The way of a run round the rocks of an earth stage (FUN-DESIGN 2.29). A search over the rock corners, made again each
 * tick from the positions alone, so it needs no state. The runner is a point (its top-left corner) and each rock an open
 * box grown by the runner's size. A leg between two corners is a diagonal and a straight part, in either order; its cost
 * is the longer offset plus a quarter of the shorter, which is exactly additive along such a leg, so every step
 * lowers the cost left by its own length: against a foe that stands still a side once chosen stays the better one and the
 * run cannot turn back or circle. Everything is a multiple of 1 / GRID px, so every sum and comparison is exact.
 */
const GRID = 1024;
/** Rocks this near the way (px, above any hero's step) make the run plan its way; farther ones leave the plain rule alone. */
const NEAR = 32;
const NODES = PATCH_MAX * 4;

/**
 * What a run does this tick. Not `routed`: the plain rule's `dir` (-1 stand). `routed`: from (`x0`, `y0`), the hero's own spot on
 * the grid, along `dir`, stopping exactly at (`x`, `y`).
 */
export interface RunStep { dir: number; routed: boolean; x0: number; y0: number; x: number; y: number }

// Scratch of one call, overwritten by the next (no allocation per tick); never read across ticks.
const RAW = new Int32Array(PATCH_MAX * 4);
const BOX = new Float64Array(PATCH_MAX * 4); // x0, y0, x1, y1 of each grown rock
const NX = new Float64Array(NODES + 1);
const NY = new Float64Array(NODES + 1);
const COST = new Float64Array(NODES + 1);
const FIRST = new Int32Array(NODES + 1); // the first corner on the way to this one
const DONE = new Uint8Array(NODES + 1);
const LEG = new Float64Array(2);
let rocks = 0;

/** `v` on the grid, rounded down. */
export const gridDown = (v: number): number => Math.floor(v * GRID) / GRID;
const up = (v: number): number => Math.ceil(v * GRID) / GRID;
const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

/** The cost of a leg (dx, dy): the longer offset plus a quarter of the shorter. */
function legCost(dx: number, dy: number): number {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  return Math.max(ax, ay) + Math.min(ax, ay) / 4;
}

/** True when the straight or diagonal part from (x, y), `len` px along the signs, crosses no grown rock (touching one is free). */
function partFree(x: number, y: number, sx: number, sy: number, len: number): boolean {
  for (let i = 0; i < rocks * 4; i += 4) {
    const x0 = (BOX[i] ?? 0) - x;
    const y0 = (BOX[i + 1] ?? 0) - y;
    const x1 = (BOX[i + 2] ?? 0) - x;
    const y1 = (BOX[i + 3] ?? 0) - y;
    let from = 0;
    let to = len;
    if (sx === 0) { if (x0 >= 0 || x1 <= 0) continue; } else {
      from = Math.max(from, sx > 0 ? x0 : -x1);
      to = Math.min(to, sx > 0 ? x1 : -x0);
    }
    if (sy === 0) { if (y0 >= 0 || y1 <= 0) continue; } else {
      from = Math.max(from, sy > 0 ? y0 : -y1);
      to = Math.min(to, sy > 0 ? y1 : -y0);
    }
    if (from < to) return false;
  }
  return true;
}

/**
 * True when the leg from (x, y) to (tx, ty) is free with the diagonal first or last. Writes to LEG where to walk first:
 * the leg's end, or the turn when the straight part comes first.
 */
function legFree(x: number, y: number, tx: number, ty: number): boolean {
  const ax = Math.abs(tx - x);
  const ay = Math.abs(ty - y);
  const sx = Math.sign(tx - x);
  const sy = Math.sign(ty - y);
  const dia = Math.min(ax, ay);
  const len = Math.max(ax, ay) - dia;
  const mx = ax > ay ? sx : 0;
  const my = ax > ay ? 0 : sy;
  LEG[0] = tx;
  LEG[1] = ty;
  if (partFree(x, y, sx, sy, dia) && partFree(x + sx * dia, y + sy * dia, mx, my, len)) return true;
  if (dia === 0 || len === 0) return false;
  const cx = x + mx * len;
  const cy = y + my * len;
  LEG[0] = cx;
  LEG[1] = cy;
  return partFree(x, y, mx, my, len) && partFree(cx, cy, sx, sy, dia);
}

/** How far (px, up to `len`) the point can go from (x, y) along one axis before a rock stops it. */
function slideLength(x: number, y: number, sx: number, sy: number, len: number): number {
  let free = len;
  for (let i = 0; i < rocks * 4; i += 4) {
    const lo = sx !== 0 ? y - (BOX[i + 1] ?? 0) : x - (BOX[i] ?? 0);
    const hi = sx !== 0 ? (BOX[i + 3] ?? 0) - y : (BOX[i + 2] ?? 0) - x;
    if (lo <= 0 || hi <= 0) continue;
    const d = sx > 0 ? (BOX[i] ?? 0) - x : sx < 0 ? x - (BOX[i + 2] ?? 0) : sy > 0 ? (BOX[i + 1] ?? 0) - y : y - (BOX[i + 3] ?? 0);
    if (d >= 0 && d < free) free = d;
  }
  return free;
}

/** Reads the rocks that hold `id`, grown by its size; false when there are none or `id` is inside one (it walks out freely). */
function readRocks(s: SimState, id: number): boolean {
  rocks = rocksFor(s, id, RAW);
  const x = s.x[id] ?? 0;
  const y = s.y[id] ?? 0;
  const w = up(s.w[id] ?? 0);
  const h = up(s.h[id] ?? 0);
  for (let i = 0; i < rocks * 4; i += 4) {
    const rx = RAW[i] ?? 0;
    const ry = RAW[i + 1] ?? 0;
    BOX[i] = rx - w;
    BOX[i + 1] = ry - h;
    BOX[i + 2] = rx + (RAW[i + 2] ?? 0);
    BOX[i + 3] = ry + (RAW[i + 3] ?? 0);
    if (x > rx - w && x < (BOX[i + 2] ?? 0) && y > ry - h && y < (BOX[i + 3] ?? 0)) return false;
  }
  return rocks > 0;
}

/** Px (on the grid) `id` can move along one axis (`sx`, `sy`) before a rock stops it, or `len` when none does. */
export function rockRoom(s: SimState, id: number, sx: number, sy: number, len: number): number {
  if (!readRocks(s, id)) return len;
  const free = slideLength(s.x[id] ?? 0, s.y[id] ?? 0, sx, sy, len);
  return free < len ? gridDown(free) : len;
}

/**
 * Plans `id`'s way to the box `gx0..gx1`, `gy0..gy1` of top-left positions. False (nothing written) when no rock is near
 * the straight way: the plain rule steps then. Else `out` holds the first walk of the shortest way round. With no way
 * into the box (a foe inside a rock, a gap too small) it is the way to the nearest place that can be reached, and a
 * stand there.
 */
export function planRun(world: SimWorld, id: number, gx0: number, gy0: number, gx1: number, gy1: number, out: RunStep): boolean {
  const s = world.state;
  if (!readRocks(s, id)) return false;
  const a = world.arena;
  const bx = a.x + a.w - up(s.w[id] ?? 0);
  const by = a.y + a.h - up(s.h[id] ?? 0);
  // Rock edges are on the grid, so rounding down never puts the point inside a rock.
  const x = clamp(gridDown(s.x[id] ?? 0), a.x, bx);
  const y = clamp(gridDown(s.y[id] ?? 0), a.y, by);
  const lox = clamp(up(gx0), a.x, bx);
  const hix = clamp(gridDown(gx1), lox, bx);
  const loy = clamp(up(gy0), a.y, by);
  const hiy = clamp(gridDown(gy1), loy, by);
  const qx = clamp(x, lox, hix);
  const qy = clamp(y, loy, hiy);
  if (!rockNear(Math.min(x, qx), Math.min(y, qy), Math.max(x, qx), Math.max(y, qy))) return false;

  // Node 0 is the runner; the rest are the rock corners it could stand at.
  let n = 1;
  NX[0] = x;
  NY[0] = y;
  for (let i = 0; i < rocks * 4; i += 4) {
    for (let k = 0; k < 4; k++) {
      const cx = BOX[i + (k & 1) * 2] ?? 0;
      const cy = BOX[i + 1 + (k & 2)] ?? 0;
      if (cx < a.x || cx > bx || cy < a.y || cy > by || !partFree(cx, cy, 0, 0, 1)) continue;
      NX[n] = cx;
      NY[n++] = cy;
    }
  }
  for (let i = 0; i < n; i++) {
    COST[i] = i === 0 ? 0 : Infinity;
    DONE[i] = 0;
    FIRST[i] = i;
  }
  let gap = Infinity; // of the best end so far: how far it stays from the box, its cost, the corner to pass first, the end
  let cost = Infinity;
  let first = 0;
  let ex = x;
  let ey = y;
  for (;;) {
    let c = -1;
    for (let i = 0; i < n; i++) if (DONE[i] === 0 && (COST[i] ?? 0) < (c < 0 ? Infinity : (COST[c] ?? 0))) c = i;
    if (c < 0 || (gap === 0 && (COST[c] ?? 0) >= cost)) break;
    DONE[c] = 1;
    const cx = NX[c] ?? 0;
    const cy = NY[c] ?? 0;
    const cc = COST[c] ?? 0;
    const tx = clamp(cx, lox, hix);
    const ty = clamp(cy, loy, hiy);
    // Ends seen from this corner: the box itself, else as far towards it as each axis goes, else the corner.
    for (let k = 0; k < 4; k++) {
      let px = cx;
      let py = cy;
      if (k === 0) {
        if (!legFree(cx, cy, tx, ty)) continue;
        px = tx;
        py = ty;
      } else if (k === 1) px += Math.sign(tx - cx) * slideLength(cx, cy, Math.sign(tx - cx), 0, Math.abs(tx - cx));
      else if (k === 2) py += Math.sign(ty - cy) * slideLength(cx, cy, 0, Math.sign(ty - cy), Math.abs(ty - cy));
      const g = legCost(tx - px, ty - py);
      const l = cc + legCost(px - cx, py - cy);
      if (g > gap || (g === gap && l >= cost)) continue;
      gap = g;
      cost = l;
      first = FIRST[c] ?? 0;
      ex = px;
      ey = py;
      if (k === 0) break;
    }
    for (let i = 1; i < n; i++) {
      const l = cc + legCost((NX[i] ?? 0) - cx, (NY[i] ?? 0) - cy);
      if (DONE[i] !== 0 || l >= (COST[i] ?? 0) || !legFree(cx, cy, NX[i] ?? 0, NY[i] ?? 0)) continue;
      COST[i] = l;
      FIRST[i] = c === 0 ? i : (FIRST[c] ?? 0);
    }
  }
  if (first === 0) legFree(x, y, ex, ey);
  else legFree(x, y, NX[first] ?? 0, NY[first] ?? 0);
  out.routed = true;
  out.x0 = x;
  out.y0 = y;
  out.x = LEG[0] ?? x;
  out.y = LEG[1] ?? y;
  out.dir = dir8FromSigns(out.x - x, out.y - y);
  return true;
}

/** True when a grown rock comes within NEAR px of the box. */
function rockNear(x0: number, y0: number, x1: number, y1: number): boolean {
  for (let i = 0; i < rocks * 4; i += 4) {
    if ((BOX[i] ?? 0) < x1 + NEAR && (BOX[i + 2] ?? 0) > x0 - NEAR && (BOX[i + 1] ?? 0) < y1 + NEAR && (BOX[i + 3] ?? 0) > y0 - NEAR) return true;
  }
  return false;
}
