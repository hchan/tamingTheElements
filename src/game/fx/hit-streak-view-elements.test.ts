import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { createStreakLayer } from './hit-streak-view';

// Unit twin of the per-element mark checks in tests/e2e/hit-mark-element.spec.ts (e2e-trophy-move-aura-pseudo3d-1223): a hit of each
// attacker element draws its own body and core colours (the e2e proves "saturated pixels" on screen). The hex values are literals
// copied from the QA r47-49 palette (fire orange, water blue, earth amber-brown, air green-white), not read from MARK_STYLE.
const WANT: readonly [string, number, number][] = [
  ['fire', 0xff6a14, 0xffc060],
  ['water', 0x1f64e0, 0x78b8ff],
  ['earth', 0x9a6428, 0xdc9a3c],
  ['air', 0x7ee0a0, 0xf0ffe6],
];

type Listener = (time: number, delta: number) => void;

function fakeScene(): { scene: Phaser.Scene; colours: Set<number>; update: (ms: number) => void } {
  const colours = new Set<number>();
  const listeners: Listener[] = [];
  const gfx = {
    setName: () => gfx,
    setDepth: () => gfx,
    setBlendMode: () => gfx,
    clear: () => { colours.clear(); return gfx; },
    fillStyle: (c: number) => { colours.add(c); return gfx; },
    fillCircle: () => gfx,
    fillTriangle: () => gfx,
    fillRect: () => gfx,
    strokeCircle: () => gfx,
    strokeEllipse: () => gfx,
    fillEllipse: () => gfx,
    lineStyle: (_w: number, c: number) => { colours.add(c); return gfx; },
    lineBetween: () => gfx,
  };
  const scene = {
    add: { graphics: () => gfx },
    events: { on: (_e: string, f: Listener) => { listeners.push(f); }, off: () => undefined, once: () => undefined },
  } as unknown as Phaser.Scene;
  return { scene, colours, update: (ms) => { for (const f of listeners) f(0, ms); } };
}

describe('hit mark colours per attacker element', () => {
  for (const [element, body, core] of WANT) {
    it(`${element}: a plain hit draws its own body and core colours`, () => {
      const { scene, colours, update } = fakeScene();
      createStreakLayer(scene, () => false).spawn(100, 100, 1, 0xffffff, 2, element as 'fire');
      update(16);
      expect(colours.has(body)).toBe(true);
      expect(colours.has(core)).toBe(true);
    });
    it(`${element}: the reduced-motion still mark draws its own body colour`, () => {
      const { scene, colours, update } = fakeScene();
      createStreakLayer(scene, () => false).still(100, 100, 1, 0xffffff, element as 'fire');
      update(16);
      expect(colours.has(body)).toBe(true);
    });
  }

  it('no two elements draw the same body colour', () => {
    expect(new Set(WANT.map((w) => w[1])).size).toBe(4);
  });
});
