/**
 * Stage terrain queries (FUN-DESIGN 2.15, WP-arcade-terrain): the pure reads and the per-hero rules that movement, the
 * projectile pass and the hit path call. The layout, the swap and the per-tick pass are in terrain-layout.ts (which
 * needs `controlledId`, so it cannot be imported by movement without a cycle).
 */
import { WEATHER_ELEMENTS } from '../../../data/arcade';
import { CHARACTERS } from '../../../data/characters';
import type { Element } from '../../../data/elements';
import { TERRAIN_AIR_PM, TERRAIN_CAP_PM, TERRAIN_FIRE_BURN_ENABLED, TERRAIN_FIRE_PM, TERRAIN_AIR_SLOW_ENABLED, TERRAIN_SLOW_PM, TERRAIN_WATER_SLOW_ENABLED } from '../../arcade-numbers';
import { SimEventKind, type EventSink } from '../../events';
import { ARCADE_WORLD_BASE, ArcadeW, type SimState } from '../../state';

const AW = (f: number): number => ARCADE_WORLD_BASE + f;
const STAGE = AW(ArcadeW.stage);
const COUNT = AW(ArcadeW.patchCount);
const P0 = AW(ArcadeW.patches);
const EARTH = 3;

/** The weather kind of an element: 1 fire, 2 water, 3 earth, 4 air, 5 void (also the stage kind of that element). */
export function elementKind(el: Element | undefined): number {
  return WEATHER_ELEMENTS.findIndex((r) => r[0] === el) + 1;
}

/** The stage element (a weather kind 1..4; 0 before round 1 and in Classic). */
export function stageOf(s: SimState): number {
  return s.arcade[STAGE] ?? 0;
}

/** The element kind of character `id` (see `elementKind`). */
export function kindOf(s: SimState, id: number): number {
  return elementKind(CHARACTERS[s.defId[id] ?? 0]?.element);
}

/** Index of the first patch whose interior overlaps the box (a zero-size box is a point), or -1. */
export function patchOver(s: SimState, x: number, y: number, w: number, h: number): number {
  const a = s.arcade;
  for (let i = 0, n = a[COUNT] ?? 0; i < n; i++) {
    const p = P0 + i * 4;
    const px = a[p] ?? 0;
    const py = a[p + 1] ?? 0;
    if (x < px + (a[p + 2] ?? 0) && px < x + w && y < py + (a[p + 3] ?? 0) && py < y + h) return i;
  }
  return -1;
}

/** The live patches as fresh plain rectangles (for observation views; never aliases the state). */
export function patchRects(s: SimState): { x: number; y: number; w: number; h: number }[] {
  const a = s.arcade;
  return Array.from({ length: a[COUNT] ?? 0 }, (_, i) => ({
    x: a[P0 + i * 4] ?? 0, y: a[P0 + i * 4 + 1] ?? 0, w: a[P0 + i * 4 + 2] ?? 0, h: a[P0 + i * 4 + 3] ?? 0,
  }));
}

/** True when `id` is of the stage's element and its centre is inside a patch: the patch effect applies to it. */
export function onPatch(s: SimState, id: number): boolean {
  const k = stageOf(s);
  return k !== 0 && kindOf(s, id) === k && patchOver(s, (s.x[id] ?? 0) + (s.w[id] ?? 0) / 2, (s.y[id] ?? 0) + (s.h[id] ?? 0) / 2, 0, 0) >= 0;
}

/** Damage pm of an attacker `id` (FUN-DESIGN 2.15): TERRAIN_FIRE_PM on a fire patch, else 1000. */
export function terrainDamagePm(s: SimState, id: number): number {
  return stageOf(s) === 1 && onPatch(s, id) ? TERRAIN_FIRE_PM : 1000;
}

/**
 * `charted` (the hit after chart and weather) with the terrain modifier `pm` on top, the total modifier capped at
 * TERRAIN_CAP_PM of `plain` (the hit without chart, weather and terrain) and never below `charted`.
 */
export function capDamage(charted: number, pm: number, plain: number): number {
  return Math.max(charted, Math.min((charted * pm) / 1000, (plain * TERRAIN_CAP_PM) / 1000));
}

/**
 * Speed pm of `id` on an air patch (FUN-DESIGN 2.15), capped; 1000 elsewhere. A dash sets its own speed (no stacking).
 * With the slow on (dark), a hero of another element whose centre is on a water or air patch gets TERRAIN_SLOW_PM
 * instead; matching heroes keep the rules above. `slow` undefined picks the per-stage flag (TERRAIN_WATER_SLOW_ENABLED
 * or TERRAIN_AIR_SLOW_ENABLED); an explicit true or false overrides both.
 */
export function terrainSpeedPm(s: SimState, id: number, slow?: boolean): number {
  const stage = stageOf(s);
  if (stage === 4 && onPatch(s, id)) return Math.min(TERRAIN_AIR_PM, TERRAIN_CAP_PM);
  const on = slow ?? slowOn(stage, TERRAIN_WATER_SLOW_ENABLED, TERRAIN_AIR_SLOW_ENABLED);
  if (on && (stage === 2 || stage === 4) && kindOf(s, id) !== stage && centreOnPatch(s, id)) return TERRAIN_SLOW_PM;
  return 1000;
}

/** Slow flag of one stage (2 = water, 4 = air): `water` on the water stage, `air` on the air stage, false elsewhere. */
export function slowOn(stage: number, water: boolean, air: boolean): boolean {
  return stage === 2 ? water : stage === 4 ? air : false;
}

/**
 * Fire patch burn (TERRAIN_FIRE_BURN_ENABLED): true when the stage is fire and the centre of `id`, a hero of
 * another element, is on a patch. The caller applies the burning over-time status.
 */
export function fireBurns(s: SimState, id: number, on: boolean = TERRAIN_FIRE_BURN_ENABLED): boolean {
  return on && stageOf(s) === 1 && kindOf(s, id) !== 1 && centreOnPatch(s, id);
}

/** True when the centre of `id` is inside any patch. */
function centreOnPatch(s: SimState, id: number): boolean {
  return patchOver(s, (s.x[id] ?? 0) + (s.w[id] ?? 0) / 2, (s.y[id] ?? 0) + (s.h[id] ?? 0) / 2, 0, 0) >= 0;
}

/**
 * Rock clamp (FUN-DESIGN 2.15): on an earth stage a hero of another element that moved into a rock goes back to
 * (x0, y0), like a wall; true then. A hero already inside one (a tag-in on an earth hero's spot) walks out freely.
 */
export function rockStop(s: SimState, id: number, x0: number, y0: number): boolean {
  if (stageOf(s) !== EARTH || kindOf(s, id) === EARTH) return false;
  const w = s.w[id] ?? 0;
  const h = s.h[id] ?? 0;
  if (patchOver(s, s.x[id] ?? 0, s.y[id] ?? 0, w, h) < 0 || patchOver(s, x0, y0, w, h) >= 0) return false;
  s.x[id] = x0;
  s.y[id] = y0;
  return true;
}

/** Copies the rocks that hold `id` (none for an earth hero or on another stage) to `out` as x, y, w, h each; returns how many. */
export function rocksFor(s: SimState, id: number, out: Int32Array): number {
  if (stageOf(s) !== EARTH || kindOf(s, id) === EARTH) return 0;
  const n = s.arcade[COUNT] ?? 0;
  for (let i = 0; i < n * 4; i++) out[i] = s.arcade[P0 + i] ?? 0;
  return n;
}

/** A projectile that ends on a rock (every owner but an earth hero); the caller removes it. Emits `projectileBlocked`. */
export function shotBlocked(s: SimState, sink: EventSink, id: number): boolean {
  if (stageOf(s) !== EARTH || kindOf(s, s.owner[id] ?? 0) === EARTH) return false;
  if (patchOver(s, s.x[id] ?? 0, s.y[id] ?? 0, s.w[id] ?? 0, s.h[id] ?? 0) < 0) return false;
  sink.emit(id, SimEventKind.projectileBlocked, { x: s.x[id] ?? 0, y: s.y[id] ?? 0 });
  return true;
}

/** Live flag (archon-terrain-rules slice C, SIM_VERSION 157): on, so a non-air shot inside an air patch bends. */
export const TERRAIN_AIR_DIVERT_ENABLED = true;
/** Whole-number bend added to a diverted shot's vertical velocity per tick while inside an air patch. */
export const AIR_DIVERT_STEP = 1;

/**
 * Air patch divert (live since SIM_VERSION 157): while a shot of a non-air owner is inside an air patch its velocity bends by a fixed
 * whole-number step (integer only, no trig). True when it bent. `on` defaults to the flag. Emits
 * `projectileDiverted {x, y}` on the tick the shot enters a patch (its previous position `px, py` was outside every patch).
 */
export function shotDiverted(s: SimState, sink: EventSink, id: number, on: boolean = TERRAIN_AIR_DIVERT_ENABLED): boolean {
  if (!on || stageOf(s) !== 4 || kindOf(s, s.owner[id] ?? 0) === 4) return false;
  if (patchOver(s, s.x[id] ?? 0, s.y[id] ?? 0, s.w[id] ?? 0, s.h[id] ?? 0) < 0) return false;
  if (patchOver(s, s.px[id] ?? 0, s.py[id] ?? 0, s.w[id] ?? 0, s.h[id] ?? 0) < 0) {
    sink.emit(id, SimEventKind.projectileDiverted, { x: s.x[id] ?? 0, y: s.y[id] ?? 0 });
  }
  s.vy[id] = (s.vy[id] ?? 0) + AIR_DIVERT_STEP;
  return true;
}

/** True when the open segment (ax, ay)-(bx, by) passes through the interior of rock `i` (an endpoint inside counts); integer cross products only. */
function segmentHitsRock(s: SimState, i: number, ax: number, ay: number, bx: number, by: number): boolean {
  const a = s.arcade;
  const rx = a[P0 + i * 4] ?? 0;
  const ry = a[P0 + i * 4 + 1] ?? 0;
  const rx2 = rx + (a[P0 + i * 4 + 2] ?? 0);
  const ry2 = ry + (a[P0 + i * 4 + 3] ?? 0);
  const inside = (x: number, y: number): boolean => x > rx && x < rx2 && y > ry && y < ry2;
  if (inside(ax, ay) || inside(bx, by)) return true;
  // The segment misses the box when all four corners lie on one strict side of its line.
  const side = (x: number, y: number): number => Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
  const sides = [side(rx, ry), side(rx2, ry), side(rx, ry2), side(rx2, ry2)];
  if (sides.every((v) => v > 0) || sides.every((v) => v < 0)) return false;
  return Math.max(ax, bx) > rx && Math.min(ax, bx) < rx2 && Math.max(ay, by) > ry && Math.min(ay, by) < ry2;
}

/**
 * Bomb cover (FUN-DESIGN 2.15): true when a rock lies between a Fire Bomb blast at (`cx`, `cy`) and `foe`'s centre
 * on an earth stage and the owner is not an earth hero; the caller skips the hit. Emits `blastBlocked {x, y}` at the
 * blast centre. A rock around the blast centre does not cover it.
 */
export function blastCover(s: SimState, sink: EventSink, owner: number, cx: number, cy: number, foe: number): boolean {
  if (stageOf(s) !== EARTH || kindOf(s, owner) === EARTH) return false;
  if (patchOver(s, cx, cy, 0, 0) >= 0) return false;
  const fx = (s.x[foe] ?? 0) + (s.w[foe] ?? 0) / 2;
  const fy = (s.y[foe] ?? 0) + (s.h[foe] ?? 0) / 2;
  for (let i = 0, n = s.arcade[COUNT] ?? 0; i < n; i++) {
    if (!segmentHitsRock(s, i, cx, cy, fx, fy)) continue;
    sink.emit(owner, SimEventKind.blastBlocked, { x: cx, y: cy });
    return true;
  }
  return false;
}
