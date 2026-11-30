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
export const FLOOR_VEIL_ALPHA: readonly number[] = [0, 0, 0, 0.5];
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

/** 1 for each `cols` x `rows` cell (tile size `tile`, top-left at (0, `originY`)) that a patch rect `[x, y, w, h]` overlaps. */
export function patchCover(rects: readonly number[], count: number, cols: number, rows: number, originY: number, tile: number): Uint8Array {
  const out = new Uint8Array(cols * rows);
  for (let i = 0; i < count; i++) {
    const x = rects[i * 4] ?? 0;
    const y = (rects[i * 4 + 1] ?? 0) - originY;
    const w = rects[i * 4 + 2] ?? 0;
    const h = rects[i * 4 + 3] ?? 0;
    if (w <= 0 || h <= 0) continue;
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
export const DECOR_PERCENT = 4;
/** Names per stage, index = stage - 1 (fire, water, earth, air); the atlas painter draws one shape per column. */
export const DECOR_NAMES: readonly (readonly string[])[] = [
  ['ember', 'ash', 'cinder', 'crack', 'scorch', 'charwood'],
  ['pebble', 'shell', 'puddle', 'reed', 'foam', 'driftwood'],
  ['rock', 'tuft', 'root', 'pebbles', 'moss', 'sprout'],
  ['feather', 'wisp', 'swirl', 'dust', 'mote', 'cloudlet'],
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
    for (const j of [i, n - 1 - i]) if (!cover?.[j]) out[j] = kind;
  }
  return out;
}

/**
 * Paints the decoration atlas (4 stage rows, DECOR_KINDS columns of `tile` px) into `ctx`: small soft blobs, strokes and arcs in
 * the stage's own muted colours, kept inside the tile. Deterministic: fixed geometry, no randomness.
 */
export function paintDecorAtlas(ctx: CanvasRenderingContext2D, tile: number): void {
  const palette = ['rgba(255,120,40,0.75)', 'rgba(150,200,230,0.7)', 'rgba(110,150,70,0.75)', 'rgba(235,240,250,0.7)'];
  const dark = ['rgba(30,18,14,0.6)', 'rgba(20,50,60,0.55)', 'rgba(50,38,22,0.6)', 'rgba(90,100,130,0.45)'];
  for (let row = 0; row < 4; row++) {
    for (let k = 0; k < DECOR_KINDS; k++) {
      const cx = k * tile + tile / 2;
      const cy = row * tile + tile / 2;
      const r = tile * (0.12 + 0.03 * (k % 3));
      ctx.fillStyle = dark[row] ?? 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.4, r * 1.6, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette[row] ?? 'rgba(255,255,255,0.6)';
      ctx.strokeStyle = palette[row] ?? 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (k % 3 === 0) ctx.ellipse(cx, cy, r, r * 0.8, k * 0.5, 0, Math.PI * 2);
      else if (k % 3 === 1) {
        ctx.moveTo(cx - r * 1.4, cy + r * 0.4);
        ctx.lineTo(cx + r * (0.4 + k * 0.1), cy - r);
      } else ctx.arc(cx, cy, r * 1.2, Math.PI * 0.1 * k, Math.PI * (0.9 + 0.1 * k));
      if (k % 3 === 0) ctx.fill();
      else ctx.stroke();
    }
  }
}
