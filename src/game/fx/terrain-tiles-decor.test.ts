import { describe, expect, it } from 'vitest';
import { DECOR_KINDS, paintDecorAtlas } from './terrain-tiles';

const TILE = 32;

/** FNV-1a over a string: a compact fingerprint of one cell's full draw-call log. */
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16);
}

/** Records every call and every property assignment (fill/stroke style, line width, alpha), split per atlas cell by its clip rect. */
function recordCells(): string[] {
  const cells: string[][] = [];
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get: (t, name: string) => {
      if (name in t) return t[name];
      return (...a: unknown[]) => {
        if (name === 'rect') cells.push([]);
        cells[cells.length - 1]?.push(`${name}(${a.map((v) => (typeof v === 'number' ? v.toFixed(4) : String(v))).join(',')})`);
      };
    },
    set: (t, name: string, v) => {
      t[name] = v;
      cells[cells.length - 1]?.push(`${name}=${typeof v === 'number' ? v.toFixed(4) : String(v)}`);
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  paintDecorAtlas(ctx, TILE);
  return cells.map((c) => c.join(';'));
}

/** Row-major (stage row, then kind) fingerprints recorded from the pre-refactor painter. */
const EXPECTED: readonly string[] = [
  '736166a6',
  '46b79e65',
  '2ea5a341',
  '689823e7',
  '892ba691',
  'd9c266d2',
  'bad6c93b',
  '92d6f4c3',
  '4ffc1a43',
  'bda571f8',
  '6f2d5284',
  'd5c285a0',
  '7c6c38c',
  '45b6f363',
  '792425ee',
  'c01f19a5',
  'ab5859eb',
  '9248dbae',
  '178b75ea',
  '8e6008f6',
  'c72260f5',
  'adca87a5',
  '97c79196',
  '84e5874b',
];

describe('paintDecorAtlas draw-call fingerprints', () => {
  it('records one log per cell', () => {
    expect(recordCells()).toHaveLength(4 * DECOR_KINDS);
  });

  it('keeps every cell draw-call identical (all 24 switch cases)', () => {
    expect(recordCells().map(fnv)).toEqual(EXPECTED);
  });
});
