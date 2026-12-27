import type { GfxCall } from './record-gfx-testkit';

/**
 * A small software painter for the recorded Graphics calls (record-gfx-testkit.ts), so a test can measure what a drawing
 * function really puts over the floor. Alpha-over in call order, one sample per pixel centre, no anti-aliasing. Covers only the calls
 * the floor painters use; an unknown drawing call throws, so a painter cannot slip past the measurement.
 */
export interface Canvas {
  /** World position of the top-left pixel. */
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** RGB, 3 numbers per pixel. */
  readonly rgb: Float64Array;
}

type Pt = { x: number; y: number };

export function canvasOf(x: number, y: number, w: number, h: number, pixel: (wx: number, wy: number) => readonly number[]): Canvas {
  const rgb = new Float64Array(w * h * 3);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) rgb.set(pixel(x + i, y + j), (j * w + i) * 3);
  return { x, y, w, h, rgb };
}

const inPoly = (pts: readonly Pt[], px: number, py: number): boolean => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i] as Pt;
    const b = pts[j] as Pt;
    if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
};

const segDist = (a: Pt, b: Pt, px: number, py: number): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len));
  return Math.hypot(px - a.x - t * dx, py - a.y - t * dy);
};

const ellipsePts = (cx: number, cy: number, w: number, h: number): Pt[] =>
  Array.from({ length: 40 }, (_, i) => ({ x: cx + (w / 2) * Math.cos((i / 40) * 2 * Math.PI), y: cy + (h / 2) * Math.sin((i / 40) * 2 * Math.PI) }));

const rectPts = (x: number, y: number, w: number, h: number): Pt[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/** Paints `calls` over `canvas`, in place. */
export function rasterize(canvas: Canvas, calls: readonly GfxCall[]): Canvas {
  let fill = { c: 0, a: 1 };
  let line = { w: 1, c: 0, a: 1 };
  let path: Pt[] = [];
  const paint = (c: number, a: number, hit: (px: number, py: number) => boolean): void => {
    const src = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    for (let j = 0; j < canvas.h; j++) {
      for (let i = 0; i < canvas.w; i++) {
        if (!hit(canvas.x + i + 0.5, canvas.y + j + 0.5)) continue;
        const k = (j * canvas.w + i) * 3;
        for (let n = 0; n < 3; n++) canvas.rgb[k + n] = (canvas.rgb[k + n] ?? 0) * (1 - a) + (src[n] ?? 0) * a;
      }
    }
  };
  const poly = (pts: readonly Pt[]): void => {
    paint(fill.c, fill.a, (px, py) => inPoly(pts, px, py));
  };
  const stroke = (pts: readonly Pt[], closed: boolean): void => {
    paint(line.c, line.a, (px, py) =>
      pts.some((p, i) => (i + 1 < pts.length || closed) && segDist(p, pts[(i + 1) % pts.length] as Pt, px, py) <= line.w / 2));
  };
  for (const { fn, args } of calls) {
    const n = args as number[];
    const [a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0] = n;
    if (fn === 'fillStyle') fill = { c: a0, a: n[1] ?? 1 };
    else if (fn === 'lineStyle') line = { w: a0, c: a1, a: n[2] ?? 1 };
    else if (fn === 'fillPoints') poly(args[0] as Pt[]);
    else if (fn === 'fillTriangle') poly([{ x: a0, y: a1 }, { x: a2, y: a3 }, { x: a4, y: a5 }]);
    else if (fn === 'fillRect') poly(rectPts(a0, a1, a2, a3));
    else if (fn === 'fillEllipse') poly(ellipsePts(a0, a1, a2, a3));
    else if (fn === 'fillCircle') poly(ellipsePts(a0, a1, 2 * a2, 2 * a2));
    else if (fn === 'strokePoints') stroke(args[0] as Pt[], args[1] === true);
    else if (fn === 'lineBetween') stroke([{ x: a0, y: a1 }, { x: a2, y: a3 }], false);
    else if (fn === 'strokeRect') stroke(rectPts(a0, a1, a2, a3), true);
    else if (fn === 'strokeTriangle') stroke([{ x: a0, y: a1 }, { x: a2, y: a3 }, { x: a4, y: a5 }], true);
    else if (fn === 'strokeEllipse') stroke(ellipsePts(a0, a1, a2, a3), true);
    else if (fn === 'strokeCircle') stroke(ellipsePts(a0, a1, 2 * a2, 2 * a2), true);
    else if (fn === 'beginPath') path = [];
    else if (fn === 'moveTo' || fn === 'lineTo') path.push({ x: a0, y: a1 });
    else if (fn === 'closePath') path.push(path[0] as Pt);
    else if (fn === 'fillPath') poly(path);
    else if (fn === 'strokePath') stroke(path, false);
    else throw new Error(`raster-gfx-testkit: unhandled call ${fn}`);
  }
  return canvas;
}
