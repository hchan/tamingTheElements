import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { HudBarPainter } from './hud-bar-painter';
import type { BarGeometry, HudCharacter } from './bars';
import { newHudFlags } from './hud-ctx';
import { TRAIL_COLOR, chipBar, slimBar } from './slim-hud';

/** The x span of the gold ghost strokes, recorded from the real drawing code. */
function ghost(p: HudBarPainter, g: BarGeometry, c: HudCharacter): [number, number][] {
  const out: [number, number][] = [];
  let color = 0;
  const gfx = {
    lineStyle: (_w: number, col: number): unknown => { color = col; return gfx; },
    lineBetween: (x0: number, _y0: number, x1: number): unknown => { if (color === TRAIL_COLOR) out.push([x0, x1]); return gfx; },
  };
  p.drawTrail(gfx as unknown as Phaser.GameObjects.Graphics, g, c);
  return out;
}

/** Seeded generator (LCG), 0..1. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

const hero = (id: number, hp: number, maxHp: number): HudCharacter => ({ id, sprite: 'x', element: 'fire', hp, maxHp, restCap: maxHp, dead: false, benched: false });

describe('HudBarPainter.drawTrail stays inside its bar', () => {
  const bars: [string, BarGeometry][] = [['main 1', slimBar(0)], ['main 2', slimBar(1)], ['chip 1', chipBar(0, 0)], ['chip 2', chipBar(1, 1)]];
  it.each(bars)('%s: a chip off a nearly full bar never sticks out past the full end', (_name, g) => {
    const rnd = seeded(20261230);
    const p = new HudBarPainter({ time: { now: 0 } } as Phaser.Scene, newHudFlags());
    let drawn = 0;
    for (let id = 0; id < 400; id++) {
      const maxHp = 200 + Math.floor(rnd() * 600);
      const lost = 1 + Math.floor(rnd() * (id % 2 ? 4 : maxHp - 1));
      ghost(p, g, hero(id, maxHp, maxHp));
      for (const [x0, x1] of ghost(p, g, hero(id, maxHp - lost, maxHp))) {
        drawn++;
        expect(x0).toBeGreaterThanOrEqual(g.minX);
        expect(x1).toBeLessThanOrEqual(g.maxX);
        expect(x1 - x0).toBeGreaterThanOrEqual(3);
      }
    }
    expect(drawn).toBeGreaterThan(0);
  });
});
