/**
 * Pure avoid-rect solver shared by the combo counter (`combo-anchor`) and the damage numbers (`hud-numbers`). No Phaser, no imports.
 * A "box" is centre `cx`, `bottom`, `halfW` x `h` (origin bottom-centre); it is grown by `gap` before it is tested against a rect.
 * `count` is how many leading entries of `rects` are live (the callers reuse pooled arrays). `fx/defence-callouts` wraps
 * these with count = rects.length, so there is one copy of the maths.
 */

export interface AvoidRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The box grown by `gap` touches the rect. Exactly `gap` apart is clear. */
export function overlap(cx: number, bottom: number, halfW: number, h: number, r: AvoidRect, gap: number): boolean {
  return cx + halfW + gap > r.x && cx - halfW - gap < r.x + r.w && bottom + gap > r.y && bottom - h - gap < r.y + r.h;
}

export function overlapsAny(cx: number, bottom: number, halfW: number, h: number, rects: readonly AvoidRect[], count: number, gap: number): boolean {
  for (let i = 0; i < count; i++) if (overlap(cx, bottom, halfW, h, rects[i] as AvoidRect, gap)) return true;
  return false;
}

/** Lifts `bottom` until the box clears the first `count` rects (bottom only moves up, `count + 1` passes settle it). */
export function lift(cx: number, bottom: number, halfW: number, h: number, rects: readonly AvoidRect[], count: number, gap: number): number {
  for (let pass = 0; pass <= count; pass++) {
    let moved = false;
    for (let i = 0; i < count; i++) {
      const r = rects[i] as AvoidRect;
      if (overlap(cx, bottom, halfW, h, r, gap)) {
        bottom = r.y - gap;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return bottom;
}

/** The x nearest `cx` beside every rect, within `[xLo + halfW, xHi - halfW]` and `maxSlide` of `anchorX`; ties go toward `centre`. */
export function slide(
  cx: number, bottom: number, halfW: number, h: number, rects: readonly AvoidRect[], count: number, gap: number,
  xLo: number, xHi: number, maxSlide: number, centre: number, anchorX: number,
): number {
  let best = cx;
  let bestD = Infinity;
  for (let i = 0; i < count; i++) {
    const r = rects[i] as AvoidRect;
    for (let side = 0; side < 2; side++) {
      const x = side === 0 ? r.x - gap - halfW : r.x + r.w + gap + halfW;
      if (x < xLo + halfW || x > xHi - halfW || Math.abs(x - anchorX) > maxSlide) continue;
      if (overlapsAny(x, bottom, halfW, h, rects, count, gap)) continue;
      const d = Math.abs(x - cx);
      if (d < bestD || (d === bestD && Math.abs(x - centre) < Math.abs(best - centre))) {
        best = x;
        bestD = d;
      }
    }
  }
  return best;
}

/** Moves `bottom` down under the rects it overlaps, never lower than `maxBottom`. */
export function drop(cx: number, bottom: number, halfW: number, h: number, rects: readonly AvoidRect[], count: number, gap: number, maxBottom: number): number {
  for (let pass = 0; pass <= count; pass++) {
    let moved = false;
    for (let i = 0; i < count; i++) {
      const r = rects[i] as AvoidRect;
      if (!overlap(cx, bottom, halfW, h, r, gap)) continue;
      const nb = r.y + r.h + gap + h;
      if (nb > maxBottom) continue;
      bottom = nb;
      moved = true;
    }
    if (!moved) break;
  }
  return bottom;
}

/** One frame of the ease from `shown` to `target` over `dtMs` (time constant `tauMs`); snaps when `snap` is set or the gap is under `settlePx`. */
export function easeToward(shown: number, target: number, dtMs: number, snap: boolean, settlePx: number, tauMs: number): number {
  const d = target - shown;
  if (snap || Math.abs(d) < settlePx) return target;
  if (!(tauMs > 0)) return target;
  if (!Number.isFinite(dtMs)) return shown;
  return shown + d * (1 - Math.exp(-Math.max(0, dtMs) / tauMs));
}

/** Fills `out` with the rect of a box whose origin is at (`ox`, `oy`) as fractions of `w` x `h` (Phaser text: `originX`, `originY`). */
export function originRect(out: AvoidRect, x: number, y: number, ox: number, oy: number, w: number, h: number): AvoidRect {
  out.x = x - ox * w;
  out.y = y - oy * h;
  out.w = w;
  out.h = h;
  return out;
}

/** Fills `out` with the rect of a bottom-centre box (centre `cx`, `bottom`, `halfW` x `h`). */
export function bottomCentreRect(out: AvoidRect, cx: number, bottom: number, halfW: number, h: number): AvoidRect {
  return originRect(out, cx, bottom, 0.5, 1, halfW * 2, h);
}
