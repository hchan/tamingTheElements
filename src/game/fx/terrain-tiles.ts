import { seedSfc32 } from '@core/index';

/**
 * The Arcade arena floor as a tile index grid (WP-tile-floor, view only). Pure: (stage, match seed, size) in, indices out,
 * from the dedicated sfc32 stream `tilefloor.<element>`, so a match looks the same on every engine and a rematch with the
 * same seed gets the same floor. Mostly plain floor, sparse decoration; the grid is point-symmetric about its centre (like
 * the patch layout), so neither side is favoured. Indices are the atlas columns of `public/assets/img/tilefloor.png`
 * (0-3 plain floor, 4-7 decoration; tools/assets/tile-gen/tilefloor.py); the view adds the stage's row.
 */

/** Atlas columns per stage row, tile size in px and the atlas's texture key and URL (relative to `<base>assets/`). */
export const TILE_COLUMNS = 8;
export const TILE_SIZE = 32;
export { TILE_TEXTURE, TILE_URL } from '../scenes/launch';

/** Pick weights per column, in percent: plain variants 0-3 (92) and the four decorations (2 each). */
export const TILE_WEIGHTS = [46, 24, 14, 8, 2, 2, 2, 2] as const;
const TOTAL_WEIGHT = TILE_WEIGHTS.reduce((a, b) => a + b, 0);

/** Stage kinds are the sim's weather kinds: 1 fire, 2 water, 3 earth, 4 air. */
const ELEMENTS = ['fire', 'water', 'earth', 'air'] as const;

/** The `cols` x `rows` grid for `stage` (1..4), row-major, each index in 0..TILE_COLUMNS-1. */
export function tileGrid(stage: number, seed: number, cols: number, rows: number): number[] {
  const n = cols * rows;
  const out = new Array<number>(n).fill(0);
  const rng = seedSfc32(seed >>> 0, `tilefloor.${ELEMENTS[stage - 1] ?? 'none'}`);
  const half = Math.ceil(n / 2);
  for (let i = 0; i < half; i++) {
    let r = rng.int(TOTAL_WEIGHT);
    let k = 0;
    while (k < TILE_COLUMNS - 1 && r >= (TILE_WEIGHTS[k] ?? 0)) r -= TILE_WEIGHTS[k++] ?? 0;
    out[i] = k;
    out[n - 1 - i] = k;
  }
  return out;
}

/**
 * Per-stage floor contrast (view only), index = stage - 1 (fire, water, earth, air). The air stage's painted floor is pale and
 * busy, so fighters and hit flashes read poorly on it: its sparse detail tiles are drawn fainter and a veil in the stage's own
 * edge colour is laid over the painted floor, flattening its light and dark. 1 / 0 leave a stage as painted.
 */
export const TILE_DETAIL_ALPHA: readonly number[] = [1, 1, 1, 0.45];
export const FLOOR_VEIL_ALPHA: readonly number[] = [0, 0.3, 0, 0.62];
/**
 * The veil's own colour per stage (replaces the stage edge colour as the veil fill): water and air floors read darker and less saturated
 * (old veil: the edge colours 0x2d4952 water, 0x3b425a air), so fighters and telegraph borders stand out; fire and earth have no veil.
 */
export const FLOOR_VEIL_COLORS: readonly number[] = [0x211716, 0x222c30, 0x383123, 0x22262e];
export const floorVeilColor = (stage: number): number => FLOOR_VEIL_COLORS[stage - 1] ?? 0x211716;
/** Patch border strength (alpha at the patch edge) and fade width (px) of the border atlas (terrain-floor.ts); picked from the tuning shots. */
export const BORDER_STRENGTH = 0.34;
export const BORDER_FADE = 14;

/**
 * Shot-only overrides (tests/e2e/arcade-floor-contrast-shots.spec.ts), read each frame in dev/test builds only:
 * `veil` replaces the stage veil alpha, `border: false` hides the patch border layer.
 */
export interface TerrainTune { veil?: number; border?: boolean }

export const tileDetailAlpha = (stage: number): number => TILE_DETAIL_ALPHA[stage - 1] ?? 1;
export const floorVeilAlpha = (stage: number): number => FLOOR_VEIL_ALPHA[stage - 1] ?? 0;

/**
 * Patch autotile borders (view only). The plain floor around a terrain patch gets a ring of border tiles so the patch's edge
 * reads as a transition instead of a hard cut. Pure: patch rects in, a tile index grid out. A border cell is a cell the patches
 * do not cover; indices 0-14 are the edge masks (bit N=1, E=2, S=4, W=8 set when that orthogonal neighbour is covered, mask - 1),
 * 15-18 the outer corners (only a diagonal neighbour covered: NE, SE, SW, NW). -1 is no tile (covered or far from a patch).
 */
export const BORDER_N = 1;
export const BORDER_E = 2;
export const BORDER_S = 4;
export const BORDER_W = 8;
export const BORDER_TILES = 19;
/** First corner index; corners run NE, SE, SW, NW. */
export const BORDER_CORNER_BASE = 15;

/** 1 for each `cols` x `rows` cell (tile size `tile`, top-left at (0, `originY`)) that a patch rect `[x, y, w, h]`, grown by `margin` px on every side, overlaps. */
export function patchCover(rects: readonly number[], count: number, cols: number, rows: number, originY: number, tile: number, margin = 0): Uint8Array {
  const out = new Uint8Array(cols * rows);
  for (let i = 0; i < count; i++) {
    const w0 = rects[i * 4 + 2] ?? 0;
    const h0 = rects[i * 4 + 3] ?? 0;
    if (w0 <= 0 || h0 <= 0) continue;
    const x = (rects[i * 4] ?? 0) - margin;
    const y = (rects[i * 4 + 1] ?? 0) - originY - margin;
    const w = w0 + 2 * margin;
    const h = h0 + 2 * margin;
    const c0 = Math.max(0, Math.floor(x / tile));
    const c1 = Math.min(cols - 1, Math.ceil((x + w) / tile) - 1);
    const r0 = Math.max(0, Math.floor(y / tile));
    const r1 = Math.min(rows - 1, Math.ceil((y + h) / tile) - 1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out[r * cols + c] = 1;
  }
  return out;
}

/** The border index grid for a cover grid (see patchCover), row-major, -1 where there is no border tile. */
export function borderGrid(cover: Uint8Array, cols: number, rows: number): number[] {
  const at = (c: number, r: number): number => (c >= 0 && c < cols && r >= 0 && r < rows ? (cover[r * cols + c] ?? 0) : 0);
  const out = new Array<number>(cols * rows).fill(-1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (at(c, r)) continue;
      const mask = (at(c, r - 1) ? BORDER_N : 0) | (at(c + 1, r) ? BORDER_E : 0) | (at(c, r + 1) ? BORDER_S : 0) | (at(c - 1, r) ? BORDER_W : 0);
      if (mask > 0) out[r * cols + c] = mask - 1;
      else if (at(c + 1, r - 1)) out[r * cols + c] = BORDER_CORNER_BASE;
      else if (at(c + 1, r + 1)) out[r * cols + c] = BORDER_CORNER_BASE + 1;
      else if (at(c - 1, r + 1)) out[r * cols + c] = BORDER_CORNER_BASE + 2;
      else if (at(c - 1, r - 1)) out[r * cols + c] = BORDER_CORNER_BASE + 3;
    }
  }
  return out;
}

/**
 * Decoration variety (view only). A sparse extra layer of natural per-stage props (no buildings, no ruins) drawn from a runtime
 * canvas atlas (no asset file): DECOR_KINDS columns per stage row. Pure: (stage, seed, size, covered cells) in, kind indices out
 * (-1 none), from the stream `tiledecor.<element>`, point-symmetric like the floor grid so neither side is favoured, and never
 * on a cell a terrain patch covers.
 */
export const DECOR_KINDS = 6;
/** Chance per cell (percent) that a decoration is placed. */
export const DECOR_PERCENT = 10;
/** Keep-out margin (px) around every hazard plate rect: no decoration cell comes closer (pass it to patchCover as `margin`). */
export const DECOR_KEEPOUT = 24;
/** Earth keeps the middle 40 % of its columns (the crystal's band) free of decoration, so its count falls by about 40 %. */
export const EARTH_CLEAR_BAND = 0.4;
/** Per-stage decor layer alpha (index = stage - 1): at least the tile detail alpha (air's 0.45 hid its props) so props read, still muted (air stays fainter). */
export const DECOR_ALPHA: readonly number[] = [1, 1, 1, 0.8];
export const decorAlpha = (stage: number): number => DECOR_ALPHA[stage - 1] ?? 1;
/** Names per stage, index = stage - 1 (fire, water, earth, air); the atlas painter draws one shape per column. */
export const DECOR_NAMES: readonly (readonly string[])[] = [
  ['ember', 'ash', 'cinder', 'crack', 'scorch', 'charwood'],
  ['pebble', 'shell', 'puddle', 'reed', 'foam', 'driftwood'],
  ['rock', 'tuft', 'root', 'pebbles', 'moss', 'sprout'],
  ['feather', 'stones', 'frostgrass', 'dust', 'mote', 'cloudlet'],
];

/** The `cols` x `rows` decoration grid for `stage` (1..4), row-major; each cell -1 or 0..DECOR_KINDS-1. `cover` (optional) blocks cells. */
export function decorGrid(stage: number, seed: number, cols: number, rows: number, cover?: Uint8Array): number[] {
  const n = cols * rows;
  const out = new Array<number>(n).fill(-1);
  const rng = seedSfc32(seed >>> 0, `tiledecor.${ELEMENTS[stage - 1] ?? 'none'}`);
  const half = Math.ceil(n / 2);
  for (let i = 0; i < half; i++) {
    const place = rng.int(100) < DECOR_PERCENT;
    const kind = rng.int(DECOR_KINDS);
    if (!place) continue;
    for (const j of [i, n - 1 - i]) {
      const c = j % cols;
      const inBand = stage === 3 && Math.abs((c + 0.5) / cols - 0.5) < EARTH_CLEAR_BAND / 2;
      if (!cover?.[j] && !inBand) out[j] = kind;
    }
  }
  return out;
}

/** Fixed integer hash in [0, n): texture jitter for the decoration painter without any random source. */
function jitter(seed: number, n: number): number {
  let x = (Math.imul(seed + 1, 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0;
  x ^= x >>> 12;
  return (x >>> 0) % n;
}

/** Props are drawn this much larger than the 32 px design grid (about 60-80 % of the tile; the cell clip still applies). */
export const PROP_SCALE = 1.3;
/** Dark ink outline every prop gets (alpha high enough to read on any floor). */
export const DECOR_EDGE = 'rgba(12,8,6,0.88)';
const EDGE = DECOR_EDGE;

/** Per-stage ink: shade, body, light and accent colours (muted, textured, grim). Index = stage - 1 (fire, water, earth, air). */
const DECOR_INK: readonly { shade: string; body: string; light: string; accent: string; edge: string }[] = [
  { shade: 'rgba(14,8,6,0.72)', body: 'rgba(58,40,32,0.85)', light: 'rgba(120,96,80,0.7)', accent: 'rgba(255,128,40,0.85)', edge: EDGE },
  { shade: 'rgba(8,24,32,0.62)', body: 'rgba(70,92,102,0.85)', light: 'rgba(170,196,206,0.75)', accent: 'rgba(120,170,190,0.7)', edge: EDGE },
  { shade: 'rgba(24,16,8,0.68)', body: 'rgba(92,74,52,0.9)', light: 'rgba(150,128,96,0.75)', accent: 'rgba(96,100,68,0.82)', edge: EDGE },
  { shade: 'rgba(34,42,70,0.55)', body: 'rgba(104,116,150,0.9)', light: 'rgba(240,244,252,0.92)', accent: 'rgba(72,88,132,0.85)', edge: EDGE },
];

type Pt = readonly [number, number];

/** Draws one decoration into the square cell at (x0, y0), `t` px wide: natural props only (no buildings, ruins or pillars). */
function paintDecor(ctx: CanvasRenderingContext2D, row: number, k: number, x0: number, y0: number, t: number): void {
  const ink = DECOR_INK[row] ?? { shade: '', body: '', light: '', accent: '', edge: '' };
  const cx = x0 + t / 2;
  const cy = y0 + t / 2;
  const u = (t / 32) * PROP_SCALE;
  const salt = row * 16 + k;
  const j = (i: number, n: number): number => jitter(salt * 31 + i, n);
  /** Strokes the current path in the stage's dark edge ink so the prop keeps its shape against the floor. */
  const outline = (w: number): void => {
    ctx.strokeStyle = ink.edge;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  const blob = (x: number, y: number, rx: number, ry: number, rot: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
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
      ctx.ellipse(cx + ox * u, cy + oy * u, rx * u, ry * u, 0, 0, Math.PI * 2);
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
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, t, t);
  ctx.clip();
  blob(cx, cy + 5 * u, 11 * u, 4 * u, 0, ink.shade); // contact shadow under every prop
  switch (row * DECOR_KINDS + k) {
    // Fire: scorched ground, embers, charred wood.
    case 0: blob(cx, cy + 2 * u, 8 * u, 5 * u, 0.3, ink.body); blob(cx, cy + u, 5 * u, 3 * u, 0.3, ink.accent); blob(cx - u, cy, 2 * u, 1.4 * u, 0, 'rgba(255,220,120,0.9)'); specks(5, 10, 8, 'rgba(255,150,50,0.8)', 0.9); break;
    case 1: blob(cx, cy + 3 * u, 11 * u, 5 * u, 0, ink.body); blob(cx - 3 * u, cy + 2 * u, 6 * u, 3 * u, 0.2, ink.light); specks(10, 10, 4, ink.shade, 1, 3); break;
    case 2: poly([[-9, 6], [-7, -3], [-1, -8], [6, -5], [9, 3], [3, 8]], ink.body); poly([[-7, -3], [-1, -8], [2, -1], [-4, 2]], ink.light); line([[-5, 4], [-1, 0], [2, 4], [5, 1]], ink.accent, 1.4); line([[-1, 0], [0, -4]], ink.accent, 1); break;
    case 3: poly([[-12, -2], [-6, -4], [-3, 0], [3, -3], [12, 1], [4, 3], [0, 1], [-5, 4]], ink.shade); line([[-11, -1], [-5, -2], [-3, 1], [3, -1], [10, 1]], ink.accent, 1.2); specks(4, 11, 4, ink.accent, 0.7, 5); break;
    case 4: blob(cx, cy + u, 13 * u, 8 * u, 0.1, ink.shade); blob(cx + u, cy + u, 9 * u, 5 * u, 0.1, 'rgba(8,4,3,0.7)'); specks(9, 12, 7, ink.light, 0.8, 7); break;
    case 5: line([[-11, 5], [-3, 0], [8, -5]], ink.body, 4); line([[-3, 0], [-1, -8]], ink.body, 2.4); line([[-8, 4], [3, -2]], ink.shade, 1.2); blob(cx + 8 * u, cy - 5 * u, 2 * u, 1.6 * u, 0, ink.accent); blob(cx - u, cy - 8 * u, 1.4 * u, 1.2 * u, 0, ink.accent); break;
    // Water: wet stones, shell, pools, reeds, foam, driftwood.
    case 6: blob(cx - 4 * u, cy + 2 * u, 6 * u, 4.5 * u, 0.2, ink.body); blob(cx + 5 * u, cy + 3 * u, 4.5 * u, 3.5 * u, -0.2, ink.body); blob(cx - 5 * u, cy, 2.6 * u, 1.6 * u, 0.2, ink.light); blob(cx + 4 * u, cy + 1.6 * u, 2 * u, 1.2 * u, 0, ink.light); break;
    case 7: for (let i = -2; i <= 2; i++) line([[0, 8], [i * 4.5, -4 + (i < 0 ? -i : i) * 2]], ink.light, 2.4); poly([[-4, 8], [0, 5], [4, 8]], ink.body); line([[-9, 2], [-5, -3], [0, -5], [5, -3], [9, 2]], ink.body, 1.4); break;
    case 8: blob(cx, cy + 2 * u, 12 * u, 6 * u, 0, ink.shade); blob(cx, cy + 2 * u, 9.5 * u, 4.5 * u, 0, 'rgba(30,60,74,0.8)'); blob(cx - 3 * u, cy + u, 4 * u, 1.6 * u, 0, ink.accent); ring(4, 1.8, 3, 3, ink.light); blob(cx + 3 * u, cy + 3.6 * u, 3.4 * u, 1.2 * u, 0, ink.shade); specks(6, 8, 3, 'rgba(12,28,36,0.5)', 0.7, 40); break;
    case 9: curve(-6, 8, -8, -2, -4, -12, ink.accent, 1.6); curve(0, 8, 1, -4, 3, -14, ink.body, 1.8); curve(5, 8, 9, 0, 8, -9, ink.accent, 1.6); blob(cx - 4 * u, cy - 12 * u, 1.2 * u, 2.6 * u, 0.3, ink.body); blob(cx + 3 * u, cy - 14 * u, 1.2 * u, 2.8 * u, 0, ink.light); break;
    case 10: cluster(7, ink.light, ink.accent, 2.2, 1.4); break;
    case 11: line([[-12, 4], [12, -2]], ink.body, 5); line([[-12, 4], [12, -2]], ink.light, 1.4); line([[-6, 2], [-5, -2]], ink.shade, 1); line([[3, 0], [4, 4]], ink.shade, 1); blob(cx + 12 * u, cy - 2 * u, 2 * u, 2.5 * u, 0.4, ink.shade); break;
    // Earth: stone, grass, roots, pebbles, moss, sprout.
    case 12: poly([[-10, 7], [-8, -2], [-2, -9], [5, -7], [10, 0], [8, 7]], ink.body); poly([[-8, -2], [-2, -9], [1, -3], [-4, 2]], ink.light); poly([[1, -3], [5, -7], [10, 0], [4, 1]], 'rgba(40,30,20,0.35)'); line([[-3, 3], [0, 6]], ink.shade, 1); break;
    case 13: for (let i = -3; i <= 3; i++) curve(i * 2, 8, i * 2.6, -2, i * 4.4, -10 + (i < 0 ? -i : i) * 1.6, i % 2 ? ink.accent : 'rgba(68,74,50,0.9)', 1.5); break;
    case 14: curve(-12, 5, -6, -8, 0, 0, ink.body, 2.8); curve(0, 0, 5, 8, 12, -4, ink.body, 2.4); curve(-4, -3, -8, -9, -12, -8, ink.light, 1.2); curve(5, 4, 8, 2, 11, 6, ink.light, 1.2); break;
    case 15: for (let i = 0; i < 6; i++) { const px = cx + (j(i * 2, 19) - 9) * u; const py = cy + (j(i * 2 + 1, 11) - 4) * u; blob(px, py, (1.8 + j(i + 9, 3)) * u, (1.4 + j(i + 12, 2)) * u, 0.3, ink.body); blob(px - 0.5 * u, py - 0.5 * u, 0.8 * u, 0.6 * u, 0, ink.light); } break;
    case 16: blob(cx, cy + 2 * u, 12 * u, 6 * u, 0, 'rgba(34,40,20,0.7)'); cluster(8, ink.accent, 'rgba(108,112,78,0.8)', 2); break;
    case 17: curve(0, 8, 1, 0, 0, -8, 'rgba(80,84,58,0.92)', 1.8); poly([[0, -3], [-8, -7], [-6, -2]], ink.accent); poly([[0, -6], [8, -11], [7, -5]], 'rgba(104,108,74,0.85)'); break;
    // Air: drifting, pale, low-contrast.
    case 18: curve(-3, 9, -2, -2, 3, -11, ink.light, 1.8); line([[-2, 5], [-8, 3]], ink.accent, 1); line([[-1, 1], [-8, -2]], ink.accent, 1); line([[0, -3], [-7, -7]], ink.accent, 1); line([[0, 2], [6, 0]], ink.accent, 1); line([[1, -3], [6, -6]], ink.accent, 1); break;
    case 19: ctx.globalAlpha = 0.7; blob(cx - 5 * u, cy + 2 * u, 6 * u, 3.6 * u, 0.1, ink.body); blob(cx + 5 * u, cy + 3 * u, 4.5 * u, 3 * u, -0.1, ink.body); blob(cx - 6 * u, cy, 2.8 * u, 1.2 * u, 0.1, ink.light); blob(cx + 4 * u, cy + 1.8 * u, 2 * u, 0.9 * u, 0, ink.light); line([[-12, 7], [-3, 6]], ink.accent, 1); break; // wind-scoured stones
    case 20: ctx.globalAlpha = 0.7; for (let i = -3; i <= 3; i++) curve(i * 2, 8, i * 2.8, -2, i * 4.2, -9 + (i < 0 ? -i : i) * 1.8, i % 2 ? ink.light : ink.body, 1.8); blob(cx - 8 * u, cy + 6 * u, 3 * u, 1.4 * u, 0, ink.light); blob(cx + 7 * u, cy + 6.5 * u, 2.4 * u, 1.2 * u, 0, ink.light); break; // frost grass and snow tufts
    case 21: specks(26, 12, 7, ink.body, 0.8); specks(12, 10, 5, ink.light, 0.7, 60); break;
    case 22: for (let i = 0; i < 4; i++) { const px = cx + (j(i * 2, 21) - 10) * u; const py = cy + (j(i * 2 + 1, 15) - 7) * u; blob(px, py, 3.6 * u, 3.6 * u, 0, ink.accent); blob(px, py, 1.4 * u, 1.4 * u, 0, ink.light); } break;
    default: blob(cx - 6 * u, cy + 2 * u, 6 * u, 4.5 * u, 0, ink.body); blob(cx + u, cy - u, 8 * u, 6 * u, 0, ink.body); blob(cx + 8 * u, cy + 2 * u, 5 * u, 4 * u, 0, ink.body); blob(cx, cy - 3 * u, 5 * u, 2.4 * u, 0, ink.light); break;
  }
  ctx.restore();
}

/**
 * Paints the decoration atlas (4 stage rows, DECOR_KINDS columns of `tile` px) into `ctx`: a runtime-drawn natural prop per
 * cell (embers and cracked char, wet stones and reeds, rock and moss, feathers and drifting dust) in the stage's own muted,
 * textured colours, clipped to its tile. Deterministic: fixed geometry plus an integer hash, no randomness.
 */
export function paintDecorAtlas(ctx: CanvasRenderingContext2D, tile: number): void {
  for (let row = 0; row < 4; row++) for (let k = 0; k < DECOR_KINDS; k++) paintDecor(ctx, row, k, k * tile, row * tile, tile);
}
