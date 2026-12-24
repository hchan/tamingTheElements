import { seedSfc32 } from '@core/index';
import { DECOR_DRAWS, makeDecorKit, type DecorInk } from './terrain-decor-draws';
import { STAGE_ELEMENTS } from './terrain-fx';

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
const ELEMENTS = STAGE_ELEMENTS;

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
 * edge colour is laid over the painted floor, flattening its light and dark. The water floor gets a veil too (arena-floor-contrast-air-water,
 * art-director follow-up a: darker, less saturated air and water floors). 1 / 0 leave a stage as painted.
 */
export const TILE_DETAIL_ALPHA: readonly number[] = [1, 1, 1, 0.45];
export const FLOOR_VEIL_ALPHA: readonly number[] = [0.14, 0.4, 0, 0.6]; // fire 0.14 (flat; no gradient): Sindarosa did not separate from the fire floor; water 0.4: Curomo contrast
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
 * Shot-only overrides (the deleted arcade-floor-contrast-shots spec, e2e-trophy-c1-delete-shots-1223), read each frame in dev/test builds only:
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
const PROP_SCALE = 1.3;
/** Dark ink outline every prop gets (alpha high enough to read on any floor). */
export const DECOR_EDGE = 'rgba(12,8,6,0.88)';
const EDGE = DECOR_EDGE;

/** Per-stage ink: shade, body, light and accent colours (muted, textured, grim). Index = stage - 1 (fire, water, earth, air). */
const DECOR_INK: readonly DecorInk[] = [
  { shade: 'rgba(14,8,6,0.72)', body: 'rgba(58,40,32,0.85)', light: 'rgba(120,96,80,0.7)', accent: 'rgba(255,128,40,0.85)', edge: EDGE },
  { shade: 'rgba(8,24,32,0.62)', body: 'rgba(70,92,102,0.85)', light: 'rgba(170,196,206,0.75)', accent: 'rgba(120,170,190,0.7)', edge: EDGE },
  { shade: 'rgba(24,16,8,0.68)', body: 'rgba(92,74,52,0.9)', light: 'rgba(150,128,96,0.75)', accent: 'rgba(96,100,68,0.82)', edge: EDGE },
  { shade: 'rgba(34,42,70,0.55)', body: 'rgba(104,116,150,0.9)', light: 'rgba(240,244,252,0.92)', accent: 'rgba(72,88,132,0.85)', edge: EDGE },
];

/** Draws one decoration into the square cell at (x0, y0), `t` px wide: natural props only (no buildings, ruins or pillars). */
function paintDecor(ctx: CanvasRenderingContext2D, row: number, k: number, x0: number, y0: number, t: number): void {
  const ink = DECOR_INK[row] ?? { shade: '', body: '', light: '', accent: '', edge: '' };
  const cx = x0 + t / 2;
  const cy = y0 + t / 2;
  const u = (t / 32) * PROP_SCALE;
  const salt = row * 16 + k;
  const j = (i: number, n: number): number => jitter(salt * 31 + i, n);
  const kit = makeDecorKit(ctx, ink, cx, cy, u, j);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, t, t);
  ctx.clip();
  kit.blob(cx, cy + 5 * u, 11 * u, 4 * u, 0, ink.shade); // contact shadow under every prop
  (DECOR_DRAWS[row * DECOR_KINDS + k] ?? DECOR_DRAWS[DECOR_DRAWS.length - 1])?.(kit);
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
