import { describe, expect, it } from 'vitest';
import { BORDER_CORNER_BASE, BORDER_FADE, BORDER_STRENGTH, BORDER_TILES, FLOOR_VEIL_ALPHA, TILE_COLUMNS, TILE_DETAIL_ALPHA, TILE_WEIGHTS, borderGrid, floorVeilAlpha, patchCover, tileDetailAlpha, tileGrid } from './terrain-tiles';

const COLS = 40;
const ROWS = 23;

describe('tileGrid', () => {
  it('is deterministic for the same stage and seed', () => {
    expect(tileGrid(1, 12345, COLS, ROWS)).toEqual(tileGrid(1, 12345, COLS, ROWS));
  });

  it('has cols*rows cells, every index in range', () => {
    for (let stage = 1; stage <= 4; stage++) {
      const g = tileGrid(stage, 7, COLS, ROWS);
      expect(g).toHaveLength(COLS * ROWS);
      expect(g.every((v) => Number.isInteger(v) && v >= 0 && v < TILE_COLUMNS)).toBe(true);
    }
  });

  it('is point-symmetric about the centre (even and odd sizes)', () => {
    for (const [c, r] of [[COLS, ROWS], [7, 5], [1, 1]] as const) {
      const g = tileGrid(2, 99, c, r);
      for (let i = 0; i < g.length; i++) expect(g[i]).toBe(g[g.length - 1 - i]);
    }
  });

  it('differs between seeds and between stages', () => {
    expect(tileGrid(1, 1, COLS, ROWS)).not.toEqual(tileGrid(1, 2, COLS, ROWS));
    expect(tileGrid(1, 1, COLS, ROWS)).not.toEqual(tileGrid(2, 1, COLS, ROWS));
  });

  it('is mostly plain floor with sparse decoration', () => {
    const g = tileGrid(3, 5, COLS, ROWS);
    const decor = g.filter((v) => v >= 4).length;
    const expected = ((TILE_WEIGHTS[4] + TILE_WEIGHTS[5] + TILE_WEIGHTS[6] + TILE_WEIGHTS[7]) / 100) * g.length;
    expect(decor).toBeGreaterThan(0);
    expect(decor).toBeLessThan(expected * 3);
    expect(g.filter((v) => v === 0).length).toBeGreaterThan(g.length * 0.3);
  });

  it('is pinned: a fixed seed gives a fixed prefix (same on every engine)', () => {
    expect(tileGrid(4, 1, 10, 2).join('')).toMatchInlineSnapshot(`"10201021033012010201"`);
  });
});

describe('floor contrast per stage', () => {
  it('lowers the air stage (4) only: fainter details and a veil over the painted floor', () => {
    expect(tileDetailAlpha(4)).toBeLessThan(0.6);
    expect(floorVeilAlpha(4)).toBe(0.5); // picked from .scratch/terrain-tuning shots (0 / 0.32 / 0.5): fighters and patch rings read best
    expect(BORDER_STRENGTH).toBe(0.34);
    expect(BORDER_FADE).toBe(14);
    for (const s of [1, 2, 3]) {
      expect(tileDetailAlpha(s)).toBe(1);
      expect(floorVeilAlpha(s)).toBe(0);
    }
    expect(TILE_DETAIL_ALPHA).toHaveLength(4);
    expect(FLOOR_VEIL_ALPHA).toHaveLength(4);
    expect(floorVeilAlpha(0)).toBe(0);
  });
});

describe('patch autotile borders', () => {
  // 6 x 5 grid, 32 px tiles from y = 0; one patch covering cells (2..3, 1..2).
  const rect = [64, 32, 64, 64];
  const grid = (): number[] => borderGrid(patchCover(rect, 1, 6, 5, 0, 32), 6, 5);
  const at = (g: number[], c: number, r: number): number | undefined => g[r * 6 + c];

  it('covers exactly the cells a rect overlaps, clipped to the grid', () => {
    const cover = patchCover([-40, -40, 80, 80, 150, 100, 500, 500], 2, 6, 5, 0, 32);
    expect(Array.from(cover.slice(0, 6))).toEqual([1, 1, 0, 0, 0, 0]);
    expect(cover[4 * 6 + 5]).toBe(1);
    expect(patchCover(rect, 1, 6, 5, 0, 32).reduce((a, b) => a + b, 0)).toBe(4);
    expect(patchCover([10, 10, 0, 50], 1, 6, 5, 0, 32).reduce((a, b) => a + b, 0)).toBe(0);
  });

  it('leaves covered cells and cells away from the patch empty', () => {
    const g = grid();
    expect(at(g, 2, 1)).toBe(-1);
    expect(at(g, 3, 2)).toBe(-1);
    expect(at(g, 0, 0)).toBe(-1);
    expect(at(g, 5, 4)).toBe(-1);
  });

  it('gives edge cells the mask of the covered side (mask - 1)', () => {
    const g = grid();
    expect(at(g, 2, 0)).toBe(4 - 1); // patch to the south
    expect(at(g, 4, 1)).toBe(8 - 1); // patch to the west
    expect(at(g, 3, 3)).toBe(1 - 1); // patch to the north
    expect(at(g, 1, 2)).toBe(2 - 1); // patch to the east
  });

  it('gives diagonal-only cells an outer corner tile, and every index is in range', () => {
    const g = grid();
    expect(at(g, 1, 0)).toBe(BORDER_CORNER_BASE + 1); // patch to the south-east
    expect(at(g, 4, 0)).toBe(BORDER_CORNER_BASE + 2); // south-west
    expect(at(g, 1, 3)).toBe(BORDER_CORNER_BASE); // north-east
    expect(at(g, 4, 3)).toBe(BORDER_CORNER_BASE + 3); // north-west
    expect(g.every((v) => v >= -1 && v < BORDER_TILES)).toBe(true);
  });

  it('combines sides where two patches meet one cell', () => {
    const g = borderGrid(patchCover([0, 32, 32, 32, 64, 32, 32, 32], 2, 3, 3, 0, 32), 3, 3);
    expect(g[1 * 3 + 1]).toBe((2 | 8) - 1);
  });
});
