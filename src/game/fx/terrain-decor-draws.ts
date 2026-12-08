import { TAU } from './tau';

/** Per-stage ink: shade, body, light, accent and edge colours. */
export type DecorInk = { shade: string; body: string; light: string; accent: string; edge: string };

type Pt = readonly [number, number];

/** Drawing kit one decoration's cell hands to its draw function: the cell centre, prop unit and the stroke/fill helpers. */
export type DecorKit = ReturnType<typeof makeDecorKit>;

/** Builds the shape helpers (blob, poly, line, curve, ring, specks, cluster) bound to one cell, ink and jitter salt. */
export function makeDecorKit(ctx: CanvasRenderingContext2D, ink: DecorInk, cx: number, cy: number, u: number, j: (i: number, n: number) => number) {
  /** Strokes the current path in the stage's dark edge ink so the prop keeps its shape against the floor. */
  const outline = (w: number): void => {
    ctx.strokeStyle = ink.edge;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  const blob = (x: number, y: number, rx: number, ry: number, rot: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
    ctx.fill();
    if (rx >= 2 * u) outline(1.1 * u);
  };
  const path = (pts: readonly Pt[]): void => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(cx + px * u, cy + py * u);
      else ctx.lineTo(cx + px * u, cy + py * u);
    });
  };
  const poly = (pts: readonly Pt[], fill: string): void => {
    ctx.fillStyle = fill;
    path(pts);
    ctx.closePath();
    ctx.fill();
    outline(1.1 * u);
  };
  const line = (pts: readonly Pt[], color: string, w: number): void => {
    if (w >= 1.6) {
      ctx.strokeStyle = ink.edge;
      ctx.lineWidth = (w + 1.6) * u;
      path(pts);
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = w * u;
    path(pts);
    ctx.stroke();
  };
  const curve = (x1: number, y1: number, qx: number, qy: number, x2: number, y2: number, color: string, w: number): void => {
    for (const [c, lw] of [[ink.edge, w + 1.6], [color, w]] as const) {
      if (c === ink.edge && w < 1.6) continue;
      ctx.strokeStyle = c;
      ctx.lineWidth = lw * u;
      ctx.beginPath();
      ctx.moveTo(cx + x1 * u, cy + y1 * u);
      ctx.quadraticCurveTo(cx + qx * u, cy + qy * u, cx + x2 * u, cy + y2 * u);
      ctx.stroke();
    }
  };
  const ring = (rx: number, ry: number, ox: number, oy: number, color: string): void => {
    for (const [c, lw] of [[ink.edge, 2.4], [color, 1.2]] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw * u;
      ctx.beginPath();
      ctx.ellipse(cx + ox * u, cy + oy * u, rx * u, ry * u, 0, 0, TAU);
      ctx.stroke();
    }
  };
  /** n deterministic specks spread over a (2*sx) x (2*sy) box. */
  const specks = (n: number, sx: number, sy: number, color: string, size: number, at = 0): void => {
    for (let i = 0; i < n; i++) {
      const x = cx + (j(at + i * 2, 2 * sx + 1) - sx) * u;
      const y = cy + (j(at + i * 2 + 1, 2 * sy + 1) - sy) * u;
      if (size < 2) blob(x, y, (size + 0.6) * u, (size + 0.6) * u * 0.8, 0, ink.edge); // dark halo so a speck reads on the floor
      blob(x, y, size * u, size * u * 0.8, 0, color);
    }
  };
  /** n jittered blobs along a low band, alternating two colours. */
  const cluster = (n: number, a: string, b: string, size: number, drop = 0): void => {
    for (let i = 0; i < n; i++) {
      const x = cx + (j(i * 2, 21) - 10) * u;
      const y = cy + (j(i * 2 + 1, 9) - 3) * u;
      const rx = (size + j(i + 20, 3)) * u;
      const ry = (size * 0.8 + j(i + 30, 2)) * u;
      if (drop > 0) blob(x + 0.6 * u, y + drop * u, rx, ry, 0, ink.shade); // soft drop shadow so a flat pad sits on the water
      blob(x, y, rx, ry, 0, i % 2 ? a : b);
      if (drop > 0) blob(x - 0.3 * u, y - 0.4 * u, rx * 0.55, ry * 0.4, 0, 'rgba(12,28,36,0.35)'); // dim mottle on the pad
    }
  };
  return { ctx, ink, cx, cy, u, j, blob, poly, line, curve, ring, specks, cluster };
}

/** One draw function per atlas cell (row * DECOR_KINDS + kind): fire, water, earth, air props, natural only. */
export const DECOR_DRAWS: readonly ((k: DecorKit) => void)[] = [
  // Fire: scorched ground, embers, charred wood.
  (k) => { const { ink, cx, cy, u, blob, specks } = k; blob(cx, cy + 2 * u, 8 * u, 5 * u, 0.3, ink.body); blob(cx, cy + u, 5 * u, 3 * u, 0.3, ink.accent); blob(cx - u, cy, 2 * u, 1.4 * u, 0, 'rgba(255,220,120,0.9)'); specks(5, 10, 8, 'rgba(255,150,50,0.8)', 0.9); }, 
  (k) => { const { ink, cx, cy, u, blob, specks } = k; blob(cx, cy + 3 * u, 11 * u, 5 * u, 0, ink.body); blob(cx - 3 * u, cy + 2 * u, 6 * u, 3 * u, 0.2, ink.light); specks(10, 10, 4, ink.shade, 1, 3); }, 
  (k) => { const { ink, poly, line } = k; poly([[-9, 6], [-7, -3], [-1, -8], [6, -5], [9, 3], [3, 8]], ink.body); poly([[-7, -3], [-1, -8], [2, -1], [-4, 2]], ink.light); line([[-5, 4], [-1, 0], [2, 4], [5, 1]], ink.accent, 1.4); line([[-1, 0], [0, -4]], ink.accent, 1); }, 
  (k) => { const { ink, poly, line, specks } = k; poly([[-12, -2], [-6, -4], [-3, 0], [3, -3], [12, 1], [4, 3], [0, 1], [-5, 4]], ink.shade); line([[-11, -1], [-5, -2], [-3, 1], [3, -1], [10, 1]], ink.accent, 1.2); specks(4, 11, 4, ink.accent, 0.7, 5); }, 
  (k) => { const { ink, cx, cy, u, blob, specks } = k; blob(cx, cy + u, 13 * u, 8 * u, 0.1, ink.shade); blob(cx + u, cy + u, 9 * u, 5 * u, 0.1, 'rgba(8,4,3,0.7)'); specks(9, 12, 7, ink.light, 0.8, 7); }, 
  (k) => { const { ink, cx, cy, u, blob, line } = k; line([[-11, 5], [-3, 0], [8, -5]], ink.body, 4); line([[-3, 0], [-1, -8]], ink.body, 2.4); line([[-8, 4], [3, -2]], ink.shade, 1.2); blob(cx + 8 * u, cy - 5 * u, 2 * u, 1.6 * u, 0, ink.accent); blob(cx - u, cy - 8 * u, 1.4 * u, 1.2 * u, 0, ink.accent); }, 
  // Water: wet stones, shell, pools, reeds, foam, driftwood.
  (k) => { const { ink, cx, cy, u, blob } = k; blob(cx - 4 * u, cy + 2 * u, 6 * u, 4.5 * u, 0.2, ink.body); blob(cx + 5 * u, cy + 3 * u, 4.5 * u, 3.5 * u, -0.2, ink.body); blob(cx - 5 * u, cy, 2.6 * u, 1.6 * u, 0.2, ink.light); blob(cx + 4 * u, cy + 1.6 * u, 2 * u, 1.2 * u, 0, ink.light); }, 
  (k) => { const { ink, poly, line } = k; for (let i = -2; i <= 2; i++) line([[0, 8], [i * 4.5, -4 + (i < 0 ? -i : i) * 2]], ink.light, 2.4); poly([[-4, 8], [0, 5], [4, 8]], ink.body); line([[-9, 2], [-5, -3], [0, -5], [5, -3], [9, 2]], ink.body, 1.4); }, 
  (k) => { const { ink, cx, cy, u, blob, ring, specks } = k; blob(cx, cy + 2 * u, 12 * u, 6 * u, 0, ink.shade); blob(cx, cy + 2 * u, 9.5 * u, 4.5 * u, 0, 'rgba(30,60,74,0.8)'); blob(cx - 3 * u, cy + u, 4 * u, 1.6 * u, 0, ink.accent); ring(4, 1.8, 3, 3, ink.light); blob(cx + 3 * u, cy + 3.6 * u, 3.4 * u, 1.2 * u, 0, ink.shade); specks(6, 8, 3, 'rgba(12,28,36,0.5)', 0.7, 40); }, 
  (k) => { const { ink, cx, cy, u, blob, curve } = k; curve(-6, 8, -8, -2, -4, -12, ink.accent, 1.6); curve(0, 8, 1, -4, 3, -14, ink.body, 1.8); curve(5, 8, 9, 0, 8, -9, ink.accent, 1.6); blob(cx - 4 * u, cy - 12 * u, 1.2 * u, 2.6 * u, 0.3, ink.body); blob(cx + 3 * u, cy - 14 * u, 1.2 * u, 2.8 * u, 0, ink.light); }, 
  (k) => { const { ink, cluster } = k; cluster(7, ink.light, ink.accent, 2.2, 1.4); }, 
  (k) => { const { ink, cx, cy, u, blob, line } = k; line([[-12, 4], [12, -2]], ink.body, 5); line([[-12, 4], [12, -2]], ink.light, 1.4); line([[-6, 2], [-5, -2]], ink.shade, 1); line([[3, 0], [4, 4]], ink.shade, 1); blob(cx + 12 * u, cy - 2 * u, 2 * u, 2.5 * u, 0.4, ink.shade); }, 
  // Earth: stone, grass, roots, pebbles, moss, sprout.
  (k) => { const { ink, poly, line } = k; poly([[-10, 7], [-8, -2], [-2, -9], [5, -7], [10, 0], [8, 7]], ink.body); poly([[-8, -2], [-2, -9], [1, -3], [-4, 2]], ink.light); poly([[1, -3], [5, -7], [10, 0], [4, 1]], 'rgba(40,30,20,0.35)'); line([[-3, 3], [0, 6]], ink.shade, 1); }, 
  (k) => { const { ink, curve } = k; for (let i = -3; i <= 3; i++) curve(i * 2, 8, i * 2.6, -2, i * 4.4, -10 + (i < 0 ? -i : i) * 1.6, i % 2 ? ink.accent : 'rgba(68,74,50,0.9)', 1.5); }, 
  (k) => { const { ink, curve } = k; curve(-12, 5, -6, -8, 0, 0, ink.body, 2.8); curve(0, 0, 5, 8, 12, -4, ink.body, 2.4); curve(-4, -3, -8, -9, -12, -8, ink.light, 1.2); curve(5, 4, 8, 2, 11, 6, ink.light, 1.2); }, 
  (k) => { const { ink, cx, cy, u, j, blob } = k; for (let i = 0; i < 6; i++) { const px = cx + (j(i * 2, 19) - 9) * u; const py = cy + (j(i * 2 + 1, 11) - 4) * u; blob(px, py, (1.8 + j(i + 9, 3)) * u, (1.4 + j(i + 12, 2)) * u, 0.3, ink.body); blob(px - 0.5 * u, py - 0.5 * u, 0.8 * u, 0.6 * u, 0, ink.light); } }, 
  (k) => { const { ink, cx, cy, u, blob, cluster } = k; blob(cx, cy + 2 * u, 12 * u, 6 * u, 0, 'rgba(34,40,20,0.7)'); cluster(8, ink.accent, 'rgba(108,112,78,0.8)', 2); }, 
  (k) => { const { ink, poly, curve } = k; curve(0, 8, 1, 0, 0, -8, 'rgba(80,84,58,0.92)', 1.8); poly([[0, -3], [-8, -7], [-6, -2]], ink.accent); poly([[0, -6], [8, -11], [7, -5]], 'rgba(104,108,74,0.85)'); }, 
  // Air: drifting, pale, low-contrast.
  (k) => { const { ink, line, curve } = k; curve(-3, 9, -2, -2, 3, -11, ink.light, 1.8); line([[-2, 5], [-8, 3]], ink.accent, 1); line([[-1, 1], [-8, -2]], ink.accent, 1); line([[0, -3], [-7, -7]], ink.accent, 1); line([[0, 2], [6, 0]], ink.accent, 1); line([[1, -3], [6, -6]], ink.accent, 1); }, 
  (k) => { const { ctx, ink, cx, cy, u, blob, line } = k; ctx.globalAlpha = 0.7; blob(cx - 5 * u, cy + 2 * u, 6 * u, 3.6 * u, 0.1, ink.body); blob(cx + 5 * u, cy + 3 * u, 4.5 * u, 3 * u, -0.1, ink.body); blob(cx - 6 * u, cy, 2.8 * u, 1.2 * u, 0.1, ink.light); blob(cx + 4 * u, cy + 1.8 * u, 2 * u, 0.9 * u, 0, ink.light); line([[-12, 7], [-3, 6]], ink.accent, 1); }, // wind-scoured stones
  (k) => { const { ctx, ink, cx, cy, u, blob, curve } = k; ctx.globalAlpha = 0.7; for (let i = -3; i <= 3; i++) curve(i * 2, 8, i * 2.8, -2, i * 4.2, -9 + (i < 0 ? -i : i) * 1.8, i % 2 ? ink.light : ink.body, 1.8); blob(cx - 8 * u, cy + 6 * u, 3 * u, 1.4 * u, 0, ink.light); blob(cx + 7 * u, cy + 6.5 * u, 2.4 * u, 1.2 * u, 0, ink.light); }, // frost grass and snow tufts
  (k) => { const { ink, specks } = k; specks(26, 12, 7, ink.body, 0.8); specks(12, 10, 5, ink.light, 0.7, 60); }, 
  (k) => { const { ink, cx, cy, u, j, blob } = k; for (let i = 0; i < 4; i++) { const px = cx + (j(i * 2, 21) - 10) * u; const py = cy + (j(i * 2 + 1, 15) - 7) * u; blob(px, py, 3.6 * u, 3.6 * u, 0, ink.accent); blob(px, py, 1.4 * u, 1.4 * u, 0, ink.light); } }, 
  (k) => { const { ink, cx, cy, u, blob } = k; blob(cx - 6 * u, cy + 2 * u, 6 * u, 4.5 * u, 0, ink.body); blob(cx + u, cy - u, 8 * u, 6 * u, 0, ink.body); blob(cx + 8 * u, cy + 2 * u, 5 * u, 4 * u, 0, ink.body); blob(cx, cy - 3 * u, 5 * u, 2.4 * u, 0, ink.light); }, 
];
