import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { ROPE_COLOR } from './defence-fx';
import { drawRope } from './defence-rope';

interface Rec { styles: number[]; lines: number; strokes: number; xs: number[] }

function fakeGraphics(): { g: Phaser.GameObjects.Graphics; rec: Rec } {
  const rec: Rec = { styles: [], lines: 0, strokes: 0, xs: [] };
  const g = {
    lineStyle: (_w: number, color: number) => { rec.styles.push(color); return g; },
    beginPath: () => g,
    moveTo: (x: number) => { rec.xs.push(x); return g; },
    lineTo: () => { rec.lines++; return g; },
    strokePath: () => { rec.strokes++; return g; },
  };
  return { g: g as unknown as Phaser.GameObjects.Graphics, rec };
}

const RIM = 0x2a1a08;

describe('drawRope', () => {
  it('grow 0 returns 0 and draws nothing', () => {
    const b = fakeGraphics();
    const f = fakeGraphics();
    expect(drawRope(b.g, f.g, 100, 50, 60, 80, 0, false)).toBe(0);
    expect(b.rec.strokes + f.rec.strokes).toBe(0);
    expect(b.rec.styles.length + f.rec.styles.length).toBe(0);
  });

  it('grow 1 draws segments on both back and front', () => {
    const b = fakeGraphics();
    const f = fakeGraphics();
    expect(drawRope(b.g, f.g, 100, 50, 60, 80, 1, false)).toBeGreaterThan(0);
    expect(b.rec.strokes).toBeGreaterThan(0);
    expect(f.rec.strokes).toBeGreaterThan(0);
    expect(b.rec.lines).toBeGreaterThan(0);
    expect(f.rec.lines).toBeGreaterThan(0);
  });

  it('strokes the dark rim before the rope colour', () => {
    const b = fakeGraphics();
    const f = fakeGraphics();
    drawRope(b.g, f.g, 100, 50, 60, 80, 1, false);
    for (const { rec } of [b, f]) {
      expect(rec.styles).toContain(RIM);
      expect(rec.styles).toContain(ROPE_COLOR);
      expect(rec.styles.lastIndexOf(RIM)).toBeLessThan(rec.styles.indexOf(ROPE_COLOR));
    }
  });

  it('a pulse below 1 pulls the loops in toward the centre', () => {
    const wide = fakeGraphics();
    const tight = fakeGraphics();
    drawRope(wide.g, wide.g, 100, 50, 60, 80, 1, false, 1);
    drawRope(tight.g, tight.g, 100, 50, 60, 80, 1, false, 0.9);
    expect(Math.abs((tight.rec.xs[0] ?? 0) - 100)).toBeLessThan(Math.abs((wide.rec.xs[0] ?? 0) - 100));
  });
});
