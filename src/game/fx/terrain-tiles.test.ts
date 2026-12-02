import { describe, expect, it } from 'vitest';
import { DECOR_KEEPOUT, EARTH_CLEAR_BAND, DECOR_KINDS, DECOR_ALPHA, DECOR_EDGE, decorAlpha, paintDecorAtlas,DECOR_NAMES, DECOR_PERCENT, decorGrid, BORDER_CORNER_BASE, BORDER_FADE, BORDER_STRENGTH, BORDER_TILES, FLOOR_VEIL_ALPHA, TILE_COLUMNS, TILE_DETAIL_ALPHA, TILE_WEIGHTS, borderGrid, floorVeilAlpha, patchCover, tileDetailAlpha, tileGrid } from './terrain-tiles';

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
  it('lowers the air stage (4): fainter details and a veil over the painted floor', () => {
    expect(tileDetailAlpha(4)).toBeLessThan(0.6);
    expect(floorVeilAlpha(4)).toBe(0.6); // was 0.5; art-director REVISE (Echo vanishes on air) +0.1
    expect(BORDER_STRENGTH).toBe(0.34);
    expect(BORDER_FADE).toBe(14);
    for (const s of [1, 2, 3]) expect(tileDetailAlpha(s)).toBe(1);
    expect(floorVeilAlpha(1)).toBe(0.14); // fire: Sindarosa did not separate from the fire floor (art-director REVISE)
    expect(floorVeilAlpha(2)).toBe(0.4); // the water floor gets a darker, less saturated veil so Curomo reads
    expect(floorVeilAlpha(3)).toBe(0);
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

describe('decoration variety', () => {
  it('has DECOR_KINDS natural names per stage, all distinct within a stage', () => {
    expect(DECOR_NAMES).toHaveLength(4);
    for (const names of DECOR_NAMES) {
      expect(names).toHaveLength(DECOR_KINDS);
      expect(new Set(names).size).toBe(DECOR_KINDS);
    }
  });

  it('is deterministic, sparse, in range and uses several kinds', () => {
    for (let stage = 1; stage <= 4; stage++) {
      const g = decorGrid(stage, 77, COLS, ROWS);
      expect(g).toEqual(decorGrid(stage, 77, COLS, ROWS));
      expect(g).toHaveLength(COLS * ROWS);
      expect(g.every((v) => v >= -1 && v < DECOR_KINDS)).toBe(true);
      const placed = g.filter((v) => v >= 0);
      expect(placed.length).toBeGreaterThan(0);
      expect(placed.length).toBeLessThan(g.length * (DECOR_PERCENT / 100) * 3);
      expect(new Set(placed).size).toBeGreaterThanOrEqual(3);
    }
  });

  it('fills roughly 8-12% of cells (earth 5-7%), drawn above the tile detail alpha', () => {
    for (let stage = 1; stage <= 4; stage++) {
      let placed = 0;
      for (let seed = 1; seed <= 10; seed++) placed += decorGrid(stage, seed, COLS, ROWS).filter((v) => v >= 0).length;
      const pct = (placed * 100) / (10 * COLS * ROWS);
      expect(pct).toBeGreaterThanOrEqual(stage === 3 ? 5 : 8); // earth: its central band is clear, about 40 % fewer props
      expect(pct).toBeLessThanOrEqual(stage === 3 ? 7 : 12);
      expect(decorAlpha(stage)).toBeGreaterThanOrEqual(tileDetailAlpha(stage));
      expect(DECOR_ALPHA[stage - 1]).toBeGreaterThanOrEqual(0.8);
    }
    expect(decorAlpha(4)).toBeGreaterThan(tileDetailAlpha(4));
  });

  it('is point-symmetric and differs between seeds and stages', () => {
    const g = decorGrid(1, 5, 7, 5);
    for (let i = 0; i < g.length; i++) expect(g[i]).toBe(g[g.length - 1 - i]);
    expect(decorGrid(1, 1, COLS, ROWS)).not.toEqual(decorGrid(1, 2, COLS, ROWS));
    expect(decorGrid(1, 1, COLS, ROWS)).not.toEqual(decorGrid(2, 1, COLS, ROWS));
  });

  it('never decorates a covered cell', () => {
    expect(decorGrid(3, 9, COLS, ROWS, new Uint8Array(COLS * ROWS).fill(1)).every((v) => v === -1)).toBe(true);
    const half = new Uint8Array(COLS * ROWS);
    for (let i = 0; i < half.length; i += 2) half[i] = 1;
    const g = decorGrid(3, 9, COLS, ROWS, half);
    expect(g.every((v, i) => !half[i] || v === -1)).toBe(true);
    expect(g.some((v) => v >= 0)).toBe(true);
  });

  it('keeps earth\'s central 40 % band clear of props, point-symmetric', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const g = decorGrid(3, seed, COLS, ROWS);
      for (let i = 0; i < g.length; i++) {
        if (Math.abs(((i % COLS) + 0.5) / COLS - 0.5) < EARTH_CLEAR_BAND / 2) expect(g[i]).toBe(-1);
      }
      expect(g.filter((v) => v >= 0).length).toBeGreaterThan(0);
    }
  });

  it('keeps every prop at least 24 px from a hazard plate rect', () => {
    expect(DECOR_KEEPOUT).toBe(24);
    const T = 32;
    const rects = [540, 460, 64, 64, 470, 330, 96, 48, 1000, 200, 120, 120];
    for (let stage = 1; stage <= 4; stage++) {
      for (let seed = 1; seed <= 10; seed++) {
        const g = decorGrid(stage, seed, COLS, ROWS, patchCover(rects, 3, COLS, ROWS, 0, T, DECOR_KEEPOUT));
        g.forEach((v, i) => {
          if (v < 0) return;
          const x0 = (i % COLS) * T;
          const y0 = Math.floor(i / COLS) * T;
          for (let r = 0; r < 3; r++) {
            const [rx, ry, rw, rh] = [rects[r * 4] ?? 0, rects[r * 4 + 1] ?? 0, rects[r * 4 + 2] ?? 0, rects[r * 4 + 3] ?? 0];
            const dx = Math.max(rx - (x0 + T), x0 - (rx + rw), 0);
            const dy = Math.max(ry - (y0 + T), y0 - (ry + rh), 0);
            expect(Math.max(dx, dy), `stage ${String(stage)} cell ${String(i)} vs plate ${String(r)}`).toBeGreaterThanOrEqual(DECOR_KEEPOUT);
          }
        });
      }
    }
  });

  it('patchCover grows a rect by its margin on every side', () => {
    expect(patchCover([64, 64, 32, 32], 1, 6, 6, 0, 32).reduce((a, b) => a + b, 0)).toBe(1);
    expect(patchCover([64, 64, 32, 32], 1, 6, 6, 0, 32, 24).reduce((a, b) => a + b, 0)).toBe(9);
  });

  it('is pinned: a fixed seed gives a fixed grid (same on every engine)', () => {
    expect(decorGrid(2, 3, 20, 10).map((v) => (v < 0 ? '.' : String(v))).join('')).toMatchInlineSnapshot(`".....2...........................0...3..4.1.....................0...2......01..............................................10......2...0.....................1.4..3...0...........................2....."`);
  });
});

describe('paintDecorAtlas', () => {
  const TILE = 32;
  type Cell = { ops: string[]; paints: number };
  /** Records every drawing call with the atlas cell it landed in (each cell starts with a clip rect). */
  function record(): { cells: Map<number, Cell>; ctx: CanvasRenderingContext2D } {
    const cells = new Map<number, Cell>();
    let key = -1;
    const state: Record<string, unknown> = {};
    const ctx = new Proxy(state, {
      get: (t, name: string) => {
        if (name in t) return t[name];
        return (...a: number[]) => {
          if (name === 'rect') {
            key = ((a[1] ?? 0) / TILE) * 100 + (a[0] ?? 0) / TILE;
            cells.set(key, { ops: [], paints: 0 });
          } else if (name !== 'save' && name !== 'restore' && name !== 'clip') {
            const c = cells.get(key);
            if (!c) return; // the clip's own beginPath, before its rect
            c.ops.push(`${name}:${a.map((v) => v.toFixed(2)).join(',')}:${String(t.fillStyle)}:${String(t.strokeStyle)}`);
            if (name === 'fill' || name === 'stroke') c.paints++;
          }
        };
      },
      set: (t, name: string, v) => ((t[name] = v), true),
    }) as unknown as CanvasRenderingContext2D;
    return { cells, ctx };
  }

  it('draws a textured prop (several shapes) in every one of the 4 x DECOR_KINDS cells, each different', () => {
    const { cells, ctx } = record();
    paintDecorAtlas(ctx, TILE);
    expect(cells.size).toBe(4 * DECOR_KINDS);
    for (const c of cells.values()) expect(c.paints).toBeGreaterThanOrEqual(4);
    expect(new Set([...cells.values()].map((c) => c.ops.join('|'))).size).toBe(4 * DECOR_KINDS);
  });

  it('draws props large (about 60-80 % of the tile) with a dark outline, on every stage', () => {
    const { ctx } = record();
    const box = new Map<number, { x0: number; y0: number; x1: number; y1: number }>();
    const strokes = new Map<number, Set<string>>();
    const grow = (k: number, x: number, y: number): void => {
      const b = box.get(k) ?? { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
      box.set(k, { x0: Math.min(b.x0, x), y0: Math.min(b.y0, y), x1: Math.max(b.x1, x), y1: Math.max(b.y1, y) });
    };
    const state = ctx as unknown as Record<string, unknown>;
    const spy = new Proxy(state, {
      get: (t, name: string) => {
        if (name === 'ellipse') return (x: number, y: number, rx: number, ry: number) => { cellOf(x, y); if (!shadow.has(cur)) { grow(cur, x - rx, y - ry); grow(cur, x + rx, y + ry); } shadow.add(cur); (t.ellipse as (...a: number[]) => void)(x, y, rx, ry); };
        if (name === 'moveTo' || name === 'lineTo') return (x: number, y: number) => { cellOf(x, y); grow(cur, x, y); (t[name] as (...a: number[]) => void)(x, y); };
        if (name === 'stroke') return () => { const s = strokes.get(cur) ?? new Set<string>(); s.add(String(t.strokeStyle)); strokes.set(cur, s); (t.stroke as () => void)(); };
        return t[name];
      },
      set: (t, name: string, v) => ((t[name] = v), true),
    }) as unknown as CanvasRenderingContext2D;
    let cur = -1;
    const shadow = new Set<number>(); // the first ellipse of a cell is its contact shadow, not part of the prop
    const cellOf = (x: number, y: number): void => { cur = Math.floor(y / TILE) * 100 + Math.floor(x / TILE); };
    paintDecorAtlas(spy, TILE);
    expect(box.size).toBe(4 * DECOR_KINDS);
    for (const [k, b] of box) {
      expect(Math.max(b.x1 - b.x0, b.y1 - b.y0), `cell ${String(k)} longest side`).toBeGreaterThanOrEqual(TILE * 0.6);
      expect(strokes.get(k)?.has(DECOR_EDGE), `cell ${String(k)} outline`).toBe(true);
    }
  });

  it('is deterministic', () => {
    const a = record();
    const b = record();
    paintDecorAtlas(a.ctx, TILE);
    paintDecorAtlas(b.ctx, TILE);
    expect([...a.cells.entries()]).toEqual([...b.cells.entries()]);
  });
});
