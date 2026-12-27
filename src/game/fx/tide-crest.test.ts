import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { drawCrest, type Crest } from './tide-crest';

/** The crest says which way the wave goes by its shape, and never leaves the box the sim hits with. */

function points(c: Partial<Crest> & Pick<Crest, 'box' | 'dir'>): [number, number][] {
  const out: [number, number][] = [];
  const g: unknown = new Proxy({}, {
    get(_t, name: string) {
      return (...a: number[]) => {
        if (name === 'moveTo' || name === 'lineTo') out.push([a[0] ?? 0, a[1] ?? 0]);
        return g;
      };
    },
  });
  drawCrest(g as Phaser.GameObjects.Graphics, { at: c.box, frame: 0, alpha: 1, highContrast: false, ...c });
  return out;
}

/** How far each point lies behind the leading edge. */
const behind = (dir: number, box: Crest['box'], [x, y]: [number, number]): number =>
  dir === 0 ? box.x + box.w - x : dir === 4 ? x - box.x : dir === 6 ? box.y + box.h - y : y - box.y;

const boxFor = (dir: number): Crest['box'] => (dir === 0 || dir === 4 ? { x: 400, y: 200, w: 120, h: 440 } : { x: 0, y: 300, w: 900, h: 120 });

describe.each([0, 2, 4, 6])('travelling dir %i', (dir) => {
  const box = boxFor(dir);
  const all = points({ box, dir });

  it('puts its tips on the leading edge and drags its spray behind, inside the box', () => {
    const back = all.map((p) => behind(dir, box, p));
    expect(Math.min(...back)).toBe(0);
    expect(Math.max(...back)).toBeGreaterThan(70);
    expect(Math.max(...back)).toBeLessThanOrEqual(120);
    for (const [x, y] of all) {
      expect(x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h).toBe(true);
    }
  });
});

it('is gone once the leading edge has left the playfield', () => {
  const box = { x: 1900, y: 200, w: 120, h: 440 };
  expect(points({ box, at: { x: 1900, y: 200, w: 20, h: 440 }, dir: 0 })).toEqual([]);
});
