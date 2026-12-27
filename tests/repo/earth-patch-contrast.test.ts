import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { canvasOf, rasterize, type Canvas } from '../../src/game/fx/raster-gfx-testkit';
import { recordGfx } from '../../src/game/fx/record-gfx-testkit';
import { drawPad } from '../../src/game/fx/terrain-pad';
import { drawRock, overlapsSpawn } from '../../src/game/fx/terrain-props';
import { decodePng, lum, ratio } from '../../tools/assets/hero-floor-contrast';
import { repoRoot as ROOT } from './helpers/repo-root';

/**
 * Earth rock patches near the fighters' start spots are drawn flat (nothing tall to hide a fighter), and the flat art all but
 * vanished into the earth floor although the sim treats the patch as a full rock (idea earth-floor-patches-hard-to-see-1227).
 * This paints the real drawing calls over the real floor pixels and counts the pixels that differ from the bare floor under
 * them by a WCAG luminance ratio of at least 1.3. The old art measured 1-2 % on the edge band and 2-4 % on the whole patch.
 * The patch colours, floor veils and layer depth are pinned in src/game/fx/terrain-props.test.ts (their modules need DOM types).
 */
const FLOOR_W = 1920;
const FLOOR_H = 536;
const EARTH_ROW = 2;
/** World y of the painted floor's top edge (WALL_Y). */
const FLOOR_Y = 184;
const EDGE = 18;
const SEEN = 1.3;

/** Three patch rects on the start spots, as seen in a real earth fight. */
const RECTS = [[408, 344, 120, 160], [890, 350, 140, 140], [1392, 332, 120, 160]] as const;

const atlas = decodePng(readFileSync(resolve(ROOT, 'public/assets/img/arenafloor.png')));
const earthFloor = (x: number, y: number): number[] => {
  const k = ((EARTH_ROW * FLOOR_H + y - FLOOR_Y) * FLOOR_W + x) * 4;
  return [atlas.rgba[k] ?? 0, atlas.rgba[k + 1] ?? 0, atlas.rgba[k + 2] ?? 0];
};

const lumAt = (c: Canvas, p: number): number => lum(c.rgb[p * 3] ?? 0, c.rgb[p * 3 + 1] ?? 0, c.rgb[p * 3 + 2] ?? 0);

const paintRock = (x: number, y: number, w: number, h: number, i: number, highContrast = false): ReturnType<typeof recordGfx>['calls'] => {
  const r = recordGfx();
  drawRock(r.gfx, x, y, w, h, i, highContrast);
  return r.calls;
};

function measure(rect: readonly [number, number, number, number], i: number): { edge: number; all: number; floorLum: number; artLum: number } {
  const [x, y, w, h] = rect;
  const floor = canvasOf(x, y, w, h, earthFloor);
  const art = rasterize(canvasOf(x, y, w, h, earthFloor), paintRock(x, y, w, h, i));
  let edge = 0;
  let edgeSeen = 0;
  let allSeen = 0;
  let floorLum = 0;
  let artLum = 0;
  for (let p = 0; p < w * h; p++) {
    const px = p % w;
    const py = Math.floor(p / w);
    const a = lumAt(art, p);
    const f = lumAt(floor, p);
    const seen = ratio(a, f) >= SEEN ? 1 : 0;
    artLum += a;
    floorLum += f;
    allSeen += seen;
    if (px < EDGE || px >= w - EDGE || py < EDGE || py >= h - EDGE) {
      edge++;
      edgeSeen += seen;
    }
  }
  return { edge: edgeSeen / edge, all: allSeen / (w * h), floorLum: floorLum / (w * h), artLum: artLum / (w * h) };
}

describe('earth rock patch on a start spot reads against the earth floor', () => {
  it.each(RECTS.map((rect, i) => ({ rect, i })))('patch $i: edge and body stand out, and the ground gets no brighter', ({ rect, i }) => {
    expect(overlapsSpawn(rect[0], rect[1], rect[2], rect[3])).toBe(true);
    const m = measure(rect, i);
    expect(m.edge).toBeGreaterThanOrEqual(0.4);
    expect(m.all).toBeGreaterThanOrEqual(0.55);
    // Darker on the whole than the bare floor, so a fighter standing on it loses no contrast.
    expect(m.artLum).toBeLessThan(m.floorLum);
  });

  it('stays muted, has no thick or boxed outline, and lies flat inside its footprint', () => {
    const [x, y, w, h] = RECTS[0];
    const calls = paintRock(x, y, w, h, 0);
    for (const { fn, args } of calls) {
      const a = args as number[];
      if (fn === 'fillStyle' || fn === 'lineStyle') {
        const color = (fn === 'fillStyle' ? a[0] : a[1]) ?? 0;
        const rgb = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
        expect((Math.max(...rgb) - Math.min(...rgb)) / Math.max(1, ...rgb)).toBeLessThanOrEqual(0.65);
      }
      if (fn === 'lineStyle') expect(a[0]).toBeLessThanOrEqual(5);
      if (fn === 'fillPoints') {
        for (const p of args[0] as { x: number; y: number }[]) {
          expect(p.x).toBeGreaterThanOrEqual(x - 8);
          expect(p.x).toBeLessThanOrEqual(x + w + 8);
          expect(p.y).toBeGreaterThanOrEqual(y - 8);
          expect(p.y).toBeLessThanOrEqual(y + h + 8);
        }
      }
    }
    expect(calls.map((c) => c.fn)).not.toContain('strokeRect');
  });

  it('keeps the high contrast frame as it was', () => {
    const [x, y, w, h] = RECTS[0];
    const plain = paintRock(x, y, w, h, 0);
    const high = paintRock(x, y, w, h, 0, true);
    expect(high.slice(0, plain.length)).toEqual(plain);
    expect(high.slice(plain.length)).toEqual([
      { fn: 'lineStyle', args: [3, 0xffffff, 1] },
      { fn: 'strokeRect', args: [x - 1, y - 1, w + 2, h + 2] },
    ]);
  });
});

describe('fire, water and air floor art is unchanged', () => {
  /** sha256 (first 16 hex) of the drawing calls, numbers rounded to 2 decimals; taken before the earth patch was redrawn. */
  it.each([
    [1, false, '3fd1a59ea26fc3ff'], [1, true, '048fe31c32bb4291'],
    [2, false, '79531821fd9d0410'], [2, true, 'abb225d3ab63aefa'],
    [4, false, '2326c2d180903e61'], [4, true, 'ea1d31f2983c8111'],
  ] as const)('pad of stage %i (high contrast %s)', (stage, highContrast, hash) => {
    const r = recordGfx();
    drawPad(r.gfx, stage, 400, 300, 140, 120, 1, highContrast);
    const json = JSON.stringify(r.calls, (_k, v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v));
    expect(createHash('sha256').update(json).digest('hex').slice(0, 16)).toBe(hash);
  });

});
