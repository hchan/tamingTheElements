import type Phaser from 'phaser';
import { loadPicture } from '../assets/load-picture';
import { arcadePlayfield } from '@core/index';
import { rgbCsv } from './color-css';
import { PAINT_TEXTURE, PAINT_URL, WALL_Y } from './terrain-stage-layout';
import { PATCH_COLORS } from './terrain-fx';
import { FLOOR_OVERHANG_H } from './arena-camera';
import {
  BORDER_CORNER_BASE, BORDER_E, BORDER_FADE, BORDER_STRENGTH, BORDER_N, BORDER_S, BORDER_TILES, BORDER_W, TILE_COLUMNS, TILE_SIZE, TILE_TEXTURE, TILE_URL,
  DECOR_KEEPOUT, DECOR_KINDS, borderGrid, decorAlpha, decorGrid, floorVeilAlpha, floorVeilColor, paintDecorAtlas, patchCover, tileDetailAlpha, tileGrid, type TerrainTune,
} from './terrain-tiles';

/**
 * The arena floor of the Arcade terrain view (WP-tile-floor, painted 2026-11-13, view only), under the patches, in two layers:
 * - a painted floor per stage (`arenafloor.png`, tools/assets/stage-gen/arena-floor.py): one continuous 1920 x 536 image from
 *   the wall down, with perspective, a pool of light where the fight is and the stage's own large-scale detail;
 *   Below the arena's 720 its bottom rows continue as a mirrored copy, so the zoomed-out camera still sees floor;
 * - over it, one Phaser tilemap layer of sparse feathered details (`tilefloor.png`, mostly transparent tiles): the grid of
 *   `tileGrid(stage, seed, ...)`, so each match scatters them differently.
 * Both atlases load lazily (so only the terrain-view chunk's matches request them); the layer is built once per stage and
 * re-filled when the stage swaps, the painted image only changes frame. After that a frame only sets alphas: nothing
 * allocates per frame. Static art, so reduced motion needs no change (the caller's fade alpha is already 1 then).
 */

const COLS = Math.ceil(arcadePlayfield().w / TILE_SIZE);
const ROWS = Math.ceil(720 / TILE_SIZE);
/** The grid is centred on the arena (its overhang is cropped equally top and bottom), so its point symmetry is the arena's. */
const ORIGIN_Y = (720 - ROWS * TILE_SIZE) / 2;
/** The top rows are left out: the stage backdrop (terrain-stage.ts) shows there, above the wall at WALL_Y. */
const BAND_ROWS = Math.round((WALL_Y - ORIGIN_Y) / TILE_SIZE);
/** Opaque: the painted floor carries its own light, so no backdrop bleed-through is needed. */
const FLOOR_ALPHA = 1;
export { PAINT_TEXTURE };
/** One painted floor per stage, stacked in stage order: from the wall to the bottom of the arena. */
const PAINT_H = 720 - WALL_Y;
const paintFrame = (stage: number): string => `floor${String(stage)}`;
const mirrorFrame = (stage: number): string => `floorm${String(stage)}`;
/**
 * The painted frame stops one row short of the stage's own floor and the mirrored copy starts there, and its frame stops short too:
 * linear filtering at either edge would otherwise pull in the next stage's dark wall shadow as a line at the seam. They do not
 * overlap: a fading floor drawn twice on one row shows as a bright line.
 */
const SEAM = 1;
/**
 * Behind the mirrored copy, a flat strip in each stage's own bottom floor colour (the mean of the painted floor's last 24 rows),
 * so nothing under the arena ever shows the clear colour (qa-r84 P7).
 */
export const EDGE_EXTRA_H = 400;
export const EDGE_COLORS: readonly number[] = [0x211716, 0x2d4952, 0x383123, 0x3b425a];
export const edgeColor = (stage: number): number => EDGE_COLORS[stage - 1] ?? 0x211716;

/** Runtime atlas of the patch border tiles: one row per stage, BORDER_TILES columns (see borderGrid), in the patch colour. */
const BORDER_TEXTURE = 'tileborder';

/** Paints the border atlas on a canvas (no asset file): a soft gradient off each covered side, a radial one in an outer corner. */
function paintBorderAtlas(scene: Phaser.Scene): void {
  const tex = scene.textures.createCanvas(BORDER_TEXTURE, BORDER_TILES * TILE_SIZE, 4 * TILE_SIZE);
  const ctx = tex?.getContext();
  if (!tex || !ctx) return;
  const T = TILE_SIZE;
  PATCH_COLORS.forEach((color, row) => {
    const rgb = rgbCsv(color);
    const ramp = (x0: number, y0: number, x1: number, y1: number): CanvasGradient => {
      const gr = ctx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, `rgba(${rgb},${String(BORDER_STRENGTH)})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      return gr;
    };
    for (let i = 0; i < BORDER_TILES; i++) {
      const x = i * T;
      const y = row * T;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, T, T);
      ctx.clip();
      if (i < BORDER_CORNER_BASE) {
        const mask = i + 1;
        const sides: readonly [number, number, number, number, number][] = [
          [BORDER_N, x, y, x, y + BORDER_FADE], [BORDER_S, x, y + T, x, y + T - BORDER_FADE],
          [BORDER_W, x, y, x + BORDER_FADE, y], [BORDER_E, x + T, y, x + T - BORDER_FADE, y],
        ];
        for (const [bit, x0, y0, x1, y1] of sides) {
          if (!(mask & bit)) continue;
          ctx.fillStyle = ramp(x0, y0, x1, y1);
          ctx.fillRect(x, y, T, T);
        }
      } else {
        const k = i - BORDER_CORNER_BASE;
        const cx = x + (k === 0 || k === 1 ? T : 0);
        const cy = y + (k === 1 || k === 2 ? T : 0);
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, BORDER_FADE);
        gr.addColorStop(0, `rgba(${rgb},${String(BORDER_STRENGTH)})`);
        gr.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = gr;
        ctx.fillRect(x, y, T, T);
      }
      ctx.restore();
    }
  });
  tex.refresh();
}

const DECOR_TEXTURE = 'tiledecor';

/** Paints the decoration atlas on a canvas the first time it is needed (no asset file). */
function ensureDecorAtlas(scene: Phaser.Scene): boolean {
  if (scene.textures.exists(DECOR_TEXTURE)) return true;
  const tex = scene.textures.createCanvas(DECOR_TEXTURE, DECOR_KINDS * TILE_SIZE, 4 * TILE_SIZE);
  const ctx = tex?.getContext();
  if (!tex || !ctx) return false;
  paintDecorAtlas(ctx, TILE_SIZE);
  tex.refresh();
  return true;
}

interface PaintStack {
  /** Shows the floor of `stage` (0 none) at `alpha`; a new stage only swaps frames and fills. */
  update(stage: number, alpha: number): void;
  destroy(): void;
}

/** The painted floor, its mirrored copy below the arena, the flat fill behind that copy and the colour veil over both. */
function mountPaint(scene: Phaser.Scene, depth: number): PaintStack {
  const tex = scene.textures.get(PAINT_TEXTURE);
  const w = arcadePlayfield().w;
  for (let k = 1; k <= 4; k++) {
    if (!tex.has(paintFrame(k))) tex.add(paintFrame(k), 0, 0, (k - 1) * PAINT_H, w, PAINT_H - SEAM);
    if (!tex.has(mirrorFrame(k))) tex.add(mirrorFrame(k), 0, 0, k * PAINT_H - FLOOR_OVERHANG_H - SEAM, w, FLOOR_OVERHANG_H);
  }
  const edge = scene.add.rectangle(0, 720, w, EDGE_EXTRA_H, edgeColor(1)).setOrigin(0, 0).setDepth(depth - 0.006);
  const paint = scene.add.image(0, WALL_Y, PAINT_TEXTURE, paintFrame(1)).setOrigin(0, 0).setDepth(depth - 0.005);
  const mirror = scene.add.image(0, 720 - SEAM, PAINT_TEXTURE, mirrorFrame(1)).setOrigin(0, 0).setFlipY(true).setDepth(depth - 0.0049);
  const veil = scene.add.rectangle(0, WALL_Y, w, PAINT_H + FLOOR_OVERHANG_H, edgeColor(1)).setOrigin(0, 0).setDepth(depth - 0.004);
  let painted = 1;
  return {
    update(stage, alpha): void {
      if (stage > 0 && stage !== painted) {
        paint.setFrame(paintFrame(stage));
        mirror.setFrame(mirrorFrame(stage));
        edge.setFillStyle(edgeColor(stage));
        veil.setFillStyle(floorVeilColor(stage));
        painted = stage;
      }
      paint.setAlpha(alpha * FLOOR_ALPHA).setVisible(stage > 0);
      mirror.setAlpha(alpha * FLOOR_ALPHA).setVisible(stage > 0);
      // Only under a full-strength floor: through a fading one the fill would tint the mirrored copy and show the seam.
      edge.setAlpha(alpha * FLOOR_ALPHA).setVisible(stage > 0 && alpha >= 1);
      const vv = tune()?.veil ?? floorVeilAlpha(stage);
      veil.setAlpha(alpha * vv).setVisible(stage > 0 && vv > 0);
    },
    destroy(): void {
      paint.destroy();
      mirror.destroy();
      edge.destroy();
      veil.destroy();
    },
  };
}

export interface TileFloor {
  /** Draws the floor of `stage` (0 none) at `alpha`; builds it the first frame the atlas is loaded. */
  update(stage: number, alpha: number, patches?: readonly number[], count?: number): void;
  /** The stage whose tiles are on the layer (0 before the atlas loads; test probe). */
  readonly stage: number;
  destroy(): void;
}

const tune = (): TerrainTune | undefined => ((import.meta.env.DEV || import.meta.env.MODE === 'test') && typeof window !== 'undefined' ? (window as { __TTE_TERRAIN_TUNE__?: TerrainTune }).__TTE_TERRAIN_TUNE__ : undefined);

/** `base` is Vite's BASE_URL; `seed` the match seed. */
export function mountTileFloor(scene: Phaser.Scene, base: string, seed: number, depth: number): TileFloor {
  let layer: Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer | undefined;
  let map: Phaser.Tilemaps.Tilemap | undefined;
  let borderLayer: Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer | undefined;
  let borderMap: Phaser.Tilemaps.Tilemap | undefined;
  let borderKey = '';
  let decorLayer: Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer | undefined;
  let decorMap: Phaser.Tilemaps.Tilemap | undefined;
  let decorKey = '';
  let paint: PaintStack | undefined;
  let built = 0;
  const root = `${base.endsWith('/') ? base : `${base}/`}assets/`;
  const atlases: readonly (readonly [string, string])[] = [[TILE_TEXTURE, TILE_URL], [PAINT_TEXTURE, PAINT_URL]];
  const missing = atlases.filter(([k]) => !scene.textures.exists(k));
  for (const [k, url] of missing) loadPicture(scene.load, k, `${root}${url}`);
  if (missing.length > 0) scene.load.start();

  const rows = (stage: number): number[][] => {
    const grid = tileGrid(stage, seed, COLS, ROWS);
    const first = (stage - 1) * TILE_COLUMNS;
    return Array.from({ length: ROWS - BAND_ROWS }, (_, y) => grid.slice((y + BAND_ROWS) * COLS, (y + BAND_ROWS + 1) * COLS).map((k) => first + k));
  };

  const build = (stage: number): void => {
    if (!layer) {
      map = scene.make.tilemap({ data: rows(stage), tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
      const tileset = map.addTilesetImage(TILE_TEXTURE, TILE_TEXTURE, TILE_SIZE, TILE_SIZE, 0, 0, 0);
      layer = (tileset && map.createLayer(0, tileset, 0, ORIGIN_Y + BAND_ROWS * TILE_SIZE)) || undefined;
      layer?.setDepth(depth);
    } else layer.putTilesAt(rows(stage), 0, 0);
    built = stage;
  };

  /** Rebuilds the border ring when the stage or the patch rects changed (not per frame). */
  const buildBorder = (stage: number, patches: readonly number[], count: number): void => {
    const key = `${String(stage)}:${patches.slice(0, count * 4).join(',')}`;
    if (key === borderKey) return;
    if (!scene.textures.exists(BORDER_TEXTURE)) paintBorderAtlas(scene);
    if (!scene.textures.exists(BORDER_TEXTURE)) return;
    const w = BORDER_TILES;
    const oy = ORIGIN_Y + BAND_ROWS * TILE_SIZE;
    const flat = borderGrid(patchCover(patches, count, COLS, ROWS - BAND_ROWS, oy, TILE_SIZE), COLS, ROWS - BAND_ROWS);
    const data = Array.from({ length: ROWS - BAND_ROWS }, (_, y) => flat.slice(y * COLS, (y + 1) * COLS).map((k) => (k < 0 ? -1 : (stage - 1) * w + k)));
    if (!borderLayer) {
      borderMap = scene.make.tilemap({ data, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
      const tileset = borderMap.addTilesetImage(BORDER_TEXTURE, BORDER_TEXTURE, TILE_SIZE, TILE_SIZE, 0, 0, 0);
      borderLayer = (tileset && borderMap.createLayer(0, tileset, 0, oy)) || undefined;
      borderLayer?.setDepth(depth + 0.001);
    } else borderLayer.putTilesAt(data, 0, 0);
    borderKey = key;
  };

  /** Rebuilds the decoration layer when the stage or the patch rects changed (not per frame). */
  const buildDecor = (stage: number, patches: readonly number[], count: number): void => {
    const key = `${String(stage)}:${patches.slice(0, count * 4).join(',')}`;
    if (key === decorKey || !ensureDecorAtlas(scene)) return;
    const oy = ORIGIN_Y + BAND_ROWS * TILE_SIZE;
    const flat = decorGrid(stage, seed, COLS, ROWS, patchCover(patches, count, COLS, ROWS, ORIGIN_Y, TILE_SIZE, DECOR_KEEPOUT)).slice(BAND_ROWS * COLS);
    const data = Array.from({ length: ROWS - BAND_ROWS }, (_, y) => flat.slice(y * COLS, (y + 1) * COLS).map((k) => (k < 0 ? -1 : (stage - 1) * DECOR_KINDS + k)));
    if (!decorLayer) {
      decorMap = scene.make.tilemap({ data, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
      const tileset = decorMap.addTilesetImage(DECOR_TEXTURE, DECOR_TEXTURE, TILE_SIZE, TILE_SIZE, 0, 0, 0);
      decorLayer = (tileset && decorMap.createLayer(0, tileset, 0, oy)) || undefined;
      decorLayer?.setDepth(depth + 0.0005);
    } else decorLayer.putTilesAt(data, 0, 0);
    decorKey = key;
  };

  return {
    update(stage, alpha, patches, count): void {
      if (stage > 0 && stage !== built && scene.textures.exists(TILE_TEXTURE)) build(stage);
      if (stage > 0 && !paint && scene.textures.exists(PAINT_TEXTURE)) paint = mountPaint(scene, depth);
      if (stage > 0 && patches && count !== undefined) buildBorder(stage, patches, count);
      if (stage > 0 && patches && count !== undefined) buildDecor(stage, patches, count);
      decorLayer?.setAlpha(alpha * decorAlpha(stage)).setVisible(stage > 0);
      borderLayer?.setAlpha(alpha).setVisible(stage > 0 && tune()?.border !== false);
      layer?.setAlpha(alpha * FLOOR_ALPHA * tileDetailAlpha(stage)).setVisible(stage > 0);
      paint?.update(stage, alpha);
    },
    get stage(): number {
      return built;
    },
    destroy(): void {
      borderLayer?.destroy();
      borderMap?.destroy();
      borderLayer = undefined;
      borderMap = undefined;
      borderKey = '';
      if (scene.textures.exists(BORDER_TEXTURE)) scene.textures.remove(BORDER_TEXTURE);
      decorLayer?.destroy();
      decorMap?.destroy();
      [decorLayer, decorMap, decorKey] = [undefined, undefined, ''];
      if (scene.textures.exists(DECOR_TEXTURE)) scene.textures.remove(DECOR_TEXTURE);
      layer?.destroy();
      map?.destroy();
      paint?.destroy();
      paint = undefined;
      layer = undefined;
      map = undefined;
    },
  };
}
