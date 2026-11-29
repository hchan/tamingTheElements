/**
 * Line-of-sight read for the view (idea wow-line-of-sight-and-pillars): does the straight segment between two points
 * cross a rock patch? Pure and allocation free; the sim's own rule (a shot ends on a rock) lives in core `shotBlocked`.
 * Integer-friendly slab test; used for cover hints, not for gameplay.
 */
export interface CoverRect { x: number; y: number; w: number; h: number }

/** True when the segment (x0,y0)-(x1,y1) touches the interior of `r` (touching an edge only does not count). */
export function segmentCrossesRect(x0: number, y0: number, x1: number, y1: number, r: CoverRect): boolean {
  let tMin = 0;
  let tMax = 1;
  const axes: [number, number, number, number][] = [
    [x0, x1 - x0, r.x, r.x + r.w],
    [y0, y1 - y0, r.y, r.y + r.h],
  ];
  for (const [p, d, lo, hi] of axes) {
    if (d === 0) {
      if (p <= lo || p >= hi) return false;
      continue;
    }
    let a = (lo - p) / d;
    let b = (hi - p) / d;
    if (a > b) [a, b] = [b, a];
    tMin = Math.max(tMin, a);
    tMax = Math.min(tMax, b);
    if (tMin >= tMax) return false;
  }
  return true;
}

/** Index of the first patch the segment crosses, or -1 (clear line). */
export function firstCover(x0: number, y0: number, x1: number, y1: number, patches: readonly CoverRect[]): number {
  for (let i = 0; i < patches.length; i++) {
    const r = patches[i];
    if (r && segmentCrossesRect(x0, y0, x1, y1, r)) return i;
  }
  return -1;
}
