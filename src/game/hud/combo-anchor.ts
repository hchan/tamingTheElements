import { COMBO_POP_SCALE, NUMBER_FAN, NUMBER_MARGIN, NUMBER_RISE_PX, NUMBER_TOP, clampNumber, type HudRect } from './arcade-hud';
import { visualBox, type Box } from '../views/hero-scale';
import { arcadeBodyScale } from '../views/display-scale';
import { lerp } from '../views/character-view-parts';
import { drop, easeToward, lift, overlap, overlapsAny, slide } from './avoid-rects';

export { drop, lift, overlap, overlapsAny, slide };

/**
 * Pure placement maths for the combo counter anchored over the victim (FR-1, combo-counter-anchoring). No Phaser, no imports of
 * `fx/defence-callouts` or `fx/pop-lanes` (those are lazy chunks; the overlap, lift, slide, drop and ease helpers live in `avoid-rects`, re-exported here,
 * and a test pins them to the fx originals). Everything is in HUD px unless it says world. The counter's box is
 * `w` x `h` (its unscaled text size) with its origin at bottom-centre, so the pop scale never feeds back into the placement.
 */

/** Gap (px) kept from every obstacle. */
export const COMBO_GAP = 8;
/** The natural spot must be clear this long before the counter eases back to it. */
export const COMBO_CLEAR_MS = 300;
/** Opacity cap of a counter that fits nowhere. */
export const COMBO_STUCK_ALPHA = 0.4;
/** A counter that stops being stuck brightens back to full over this long (it still goes faint at once when it becomes stuck). */
export const COMBO_STUCK_RECOVER_MS = 160;
/** A slide may go this far past the number lane's edge. */
const COMBO_SLIDE_EXTRA = 40;
/** Damage-number lane: horizontal and upward fan reach (from NUMBER_FAN, in HUD px at s = 1) and half the width of one number. */
export const COMBO_FAN_X = Math.max(...NUMBER_FAN.map(([x]) => Math.abs(x)));
export const COMBO_FAN_UP = Math.max(...NUMBER_FAN.map(([, y]) => Math.abs(y)));
const NUMBER_HALF_W = 35;
/** The tallest number is at least this high (the 38 px hit size). */
export const NUMBER_H_MIN = 38;
/** Gap (px) kept under a status chip or label. */
const COMBO_CEIL_PAD = 4;
const COMBO_SETTLE_PX = 0.5;
const COMBO_EASE_TAU_MS = 35;
export const COMBO_POP_MAX = 1 + COMBO_POP_SCALE;
/** Lowest a counter's bottom may sit above the frame bottom (the action bar), as `clampNumber` has it. */
const BOTTOM_INSET = 88;

/** True on desktop pointers when the model has an anchor; everything else keeps the fixed slot. */
export const comboMode = (anchored: boolean): 'anchored' | 'band' =>
  anchored ? 'anchored' : 'band';

interface VictimAnchor {
  headX: number;
  headY: number;
  laneX: number;
}

/**
 * The victim's drawn head in WORLD px: `headX`/`headY` are the top centre of the visual box (the same box `character-view` draws),
 * `laneX` the sim-box centre where damage numbers spawn. `box` is a scratch box; `out` is filled and returned.
 */
export function victimAnchor(px: number, x: number, py: number, y: number, w: number, h: number, framePos: number, worldW: number, box: Box, out: VictimAnchor, sprite = ''): VictimAnchor {
  const lx = lerp(px, x, framePos);
  const ly = lerp(py, y, framePos);
  const vb = visualBox(lx, ly, w, h, arcadeBodyScale(sprite, h), box, worldW);
  out.headX = vb.x + vb.w / 2;
  out.headY = vb.y;
  out.laneX = lx + w / 2;
  return out;
}

export interface NumberLane {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The strip over the victim the damage numbers use, as a rect: `laneX` its centre, `headY` the head top (both HUD px), `s` the
 * HUD px per world px, `numberH` the tallest number so far. Writes and returns `out`.
 */
export function numberLane(laneX: number, headY: number, s: number, numberH: number, out: NumberLane): NumberLane {
  const half = COMBO_FAN_X * s + NUMBER_HALF_W;
  const top = Math.max(NUMBER_TOP, headY - (COMBO_FAN_UP * s + NUMBER_RISE_PX + numberH));
  const bottom = Math.max(headY, NUMBER_TOP + numberH);
  out.x = laneX - half;
  out.y = top;
  out.w = half * 2;
  out.h = Math.max(0, bottom - top);
  return out;
}

/** The HUD y a counter spanning HUD x `x0`..`x1` must stay below: `floor`, or under any rect (status chip, label) it would pass behind. */
export function comboCeil(rects: readonly HudRect[], count: number, x0: number, x1: number, floor = NUMBER_TOP, pad = COMBO_CEIL_PAD): number {
  let ceil = floor;
  for (let i = 0; i < count; i++) {
    const r = rects[i];
    if (r && x1 > r.x && x0 < r.x + r.w) ceil = Math.max(ceil, r.y + r.h + pad);
  }
  return ceil;
}

/** One frame of the ease from `shown` to `target` over `dtMs`; snaps when `snap` is set or the gap is under half a pixel. */
export const easeTo = (shown: number, target: number, dtMs: number, snap: boolean): number => easeToward(shown, target, dtMs, snap, COMBO_SETTLE_PX, COMBO_EASE_TAU_MS);

/** Stuck-fade memory (1 = fully faint, 0 = normal): jumps to 1 when stuck, eases down to 0 afterwards; snaps with reduced motion. */
export function stuckMix(mix: number, stuck: boolean, dtMs: number, reduced: boolean): number {
  if (stuck) return 1;
  if (reduced) return 0;
  return Math.max(0, mix - Math.max(0, dtMs) / COMBO_STUCK_RECOVER_MS);
}

/** Opacity of a counter given its stuck mix: `alpha` blended toward the stuck cap. */
export function stuckAlpha(alpha: number, mix: number): number {
  return alpha - mix * (alpha - Math.min(alpha, COMBO_STUCK_ALPHA));
}

/**
 * The largest milestone-pop scale (1..COMBO_POP_MAX) the counter at centre `x`, bottom `b` (unscaled `w` x `h`) may use and still
 * stay under the ceiling (`ceil`, taken over the widest spread) and inside the frame margins.
 */
export function popCap(x: number, b: number, halfW: number, h: number, ceil: number, frame: HudRect): number {
  const up = h > 0 ? (b - ceil) / h : COMBO_POP_MAX;
  const left = halfW > 0 ? (x - frame.x - NUMBER_MARGIN) / halfW : COMBO_POP_MAX;
  const right = halfW > 0 ? (frame.x + frame.w - NUMBER_MARGIN - x) / halfW : COMBO_POP_MAX;
  return Math.max(1, Math.min(COMBO_POP_MAX, up, left, right));
}

/**
 * `cap` (>= 1) lowered so the popped counter (scaled about its bottom centre) still keeps `COMBO_GAP` from every obstacle; the
 * placement itself uses the unscaled box, so without this a pop shrinks the gap. 1 when it already touches (stuck included).
 */
export function obstacleCap(cx: number, bottom: number, halfW: number, h: number, rects: readonly HudRect[], count: number, cap: number): number {
  if (cap <= 1 || !overlapsAny(cx, bottom, halfW * cap, h * cap, rects, count, COMBO_GAP)) return cap;
  let lo = 1;
  let hi = cap;
  for (let n = 0; n < 12; n++) {
    const mid = (lo + hi) / 2;
    if (overlapsAny(cx, bottom, halfW * mid, h * mid, rects, count, COMBO_GAP)) hi = mid;
    else lo = mid;
  }
  return lo;
}

/** Per-team placement memory: the shown and target offsets from the natural spot, and how long the natural spot has been clear. */
export interface PlaceState {
  dx: number;
  dy: number;
  tx: number;
  ty: number;
  clearMs: number;
  placed: boolean;
}

export function newPlaceState(): PlaceState {
  return { dx: 0, dy: 0, tx: 0, ty: 0, clearMs: 0, placed: false };
}

export function resetPlaceState(s: PlaceState): void {
  s.dx = s.dy = s.tx = s.ty = s.clearMs = 0;
  s.placed = false;
}

export interface PlaceInput {
  /** Natural spot: the head's x and the bottom `COMBO_GAP` above the number lane. */
  headX: number;
  b0: number;
  /** Unscaled text size. */
  w: number;
  h: number;
  frame: HudRect;
  /** The HUD furniture the counter stays under (status chips, labels, bench chips), first `ceilCount` entries. */
  ceilRects: readonly HudRect[];
  ceilCount: number;
  /** What the counter stays clear of (pops, call-outs, the number lane, the other counter, the terrain badge), first `count` entries. */
  obstacles: readonly HudRect[];
  count: number;
  /** A new combo, a new victim or a first placement: jump instead of easing. */
  fresh: boolean;
  reduced: boolean;
  dtMs: number;
}

export interface PlaceOut {
  /** Centre x and bottom y to draw at (origin 0.5, 1). */
  x: number;
  y: number;
  /** Where the shown offsets are heading, as a centre/bottom. */
  targetX: number;
  targetY: number;
  /** Nothing fits: drawn at the natural spot at most `COMBO_STUCK_ALPHA`. */
  stuck: boolean;
  settled: boolean;
  /** The ceiling over the counter's x-range, and the pop cap at the shown spot. */
  ceil: number;
  popMax: number;
  maxSlide: number;
}

export function newPlaceOut(): PlaceOut {
  return { x: 0, y: 0, targetX: 0, targetY: 0, stuck: false, settled: true, ceil: NUMBER_TOP, popMax: 1, maxSlide: 0 };
}

/**
 * Places the counter: tries, in order, keeping a still-valid spot (reduced motion), the natural spot once clear, the last offsets,
 * a lift, a slide, a drop, and finally gives up (stuck). Eases toward the target, then clamps like a damage number.
 * `lane` is the number lane rect (already among `obstacles`), used only to bound a slide. Writes and returns `out`.
 */
export function placeCombo(st: PlaceState, i: PlaceInput, lane: HudRect, out: PlaceOut): PlaceOut {
  const halfW = i.w / 2;
  const h = i.h;
  const f = i.frame;
  const xLo = f.x + NUMBER_MARGIN;
  const xHi = f.x + f.w - NUMBER_MARGIN;
  const bMax = f.y + f.h - BOTTOM_INSET;
  const centre = f.x + f.w / 2;
  const ceilAt = (cx: number): number => comboCeil(i.ceilRects, i.ceilCount, cx - halfW, cx + halfW);
  const ok = (cx: number, b: number): boolean =>
    cx - halfW >= xLo - 1e-6 && cx + halfW <= xHi + 1e-6 && b <= bMax + 1e-6 && b - h >= ceilAt(cx) - 1e-6 && !overlapsAny(cx, b, halfW, h, i.obstacles, i.count, COMBO_GAP);
  const maxSlide = lane.w / 2 + COMBO_GAP + halfW + COMBO_SLIDE_EXTRA;
  out.maxSlide = maxSlide;
  const natural = ok(i.headX, i.b0);
  st.clearMs = natural ? st.clearMs + Math.max(0, i.dtMs) : 0;
  const fresh = i.fresh || !st.placed;
  let found = false as boolean;
  let tx = 0;
  let ty = 0;
  const take = (cx: number, b: number): boolean => {
    if (!ok(cx, b)) return false;
    tx = cx - i.headX;
    ty = b - i.b0;
    found = true;
    return true;
  };
  // A counter pushed down to the ceiling keeps room for the milestone pop (scaled about its bottom), or popMax would sit at 1.
  const withCeil = (cx: number, b: number): number => Math.max(b, ceilAt(cx) + h * COMBO_POP_MAX);
  const keep = !fresh && (i.reduced ? take(i.headX + st.dx, i.b0 + st.dy) : false);
  if (!keep && !((natural && (fresh || st.clearMs >= COMBO_CLEAR_MS)) && take(i.headX, i.b0)) && !(!fresh && take(i.headX + st.tx, i.b0 + st.ty))) {
    // Lift above what it overlaps, then keep under the ceiling.
    const lifted = withCeil(i.headX, lift(i.headX, i.b0, halfW, h, i.obstacles, i.count, COMBO_GAP));
    if (!take(i.headX, lifted)) {
      const slideB = withCeil(i.headX, i.b0);
      const slid = slide(i.headX, slideB, halfW * COMBO_POP_MAX /* clear by the popped half-width, or obstacleCap drops popMax to 1 */, h, i.obstacles, i.count, COMBO_GAP, xLo, xHi, maxSlide, centre, i.headX);
      const sb = withCeil(slid, lift(slid, withCeil(slid, i.b0), halfW, h, i.obstacles, i.count, COMBO_GAP));
      if (!take(slid, sb)) {
        const dropped = drop(i.headX, i.b0, halfW, h, i.obstacles, i.count, COMBO_GAP, i.b0);
        // Last, the slide's own clear row: re-lifting from b0 can jump above a side rect (orbs) and the ceiling pushes it back in.
        if (!take(i.headX, dropped) && slid !== i.headX) take(slid, slideB);
      }
    }
  }
  out.stuck = !found;
  if (!found) {
    tx = 0;
    ty = 0;
  }
  st.tx = tx;
  st.ty = ty;
  const snap = fresh || i.reduced;
  st.dx = easeTo(st.dx, tx, i.dtMs, snap);
  st.dy = easeTo(st.dy, ty, i.dtMs, snap);
  st.placed = true;
  out.targetX = i.headX + tx;
  out.targetY = i.b0 + ty;
  out.settled = Math.abs(st.dx - tx) < COMBO_SETTLE_PX && Math.abs(st.dy - ty) < COMBO_SETTLE_PX;
  // The hard limits: under the ceiling, then on screen like a damage number (no rects to avoid).
  // The sideways clamp can move a head past a wall under a different chip, so look the ceiling up again at the clamped x
  // (two passes at most, so it cannot bounce between two chips).
  const cx = i.headX + st.dx;
  const by = i.b0 + st.dy;
  let hard = clampNumber(cx, Math.max(by, ceilAt(cx) + h), halfW, h, f, []);
  for (let pass = 0; pass < 2; pass++) {
    if (hard.y - h >= ceilAt(hard.x) - 1e-6) break;
    hard = clampNumber(hard.x, Math.max(by, ceilAt(hard.x) + h), halfW, h, f, []);
  }
  out.x = hard.x;
  out.y = hard.y;
  out.ceil = ceilAt(hard.x);
  const cap = popCap(hard.x, hard.y, halfW, h, comboCeil(i.ceilRects, i.ceilCount, hard.x - COMBO_POP_MAX * halfW, hard.x + COMBO_POP_MAX * halfW), f);
  out.popMax = obstacleCap(hard.x, hard.y, halfW, h, i.obstacles, i.count, cap);
  return out;
}
