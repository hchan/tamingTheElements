import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { RUNE_HALO, RUNE_LINE, drawPad } from './terrain-pad';

type Call = { name: string; args: unknown[] };

/** Chainable Graphics fake: every method records its call and returns the proxy. */
function fakeGfx(): { g: Phaser.GameObjects.Graphics; calls: Call[] } {
  const calls: Call[] = [];
  const g: unknown = new Proxy({}, {
    get: (_t, name: string) => (...args: unknown[]) => {
      calls.push({ name, args });
      return g;
    },
  });
  return { g: g as Phaser.GameObjects.Graphics, calls };
}

const draw = (stage: number, i = 0, hc = false): Call[] => {
  const { g, calls } = fakeGfx();
  drawPad(g, stage, 100, 200, 160, 120, i, hc);
  return calls;
};
const count = (calls: Call[], name: string): number => calls.filter((c) => c.name === name).length;

describe('drawPad', () => {
  it('is deterministic for the same stage, index and rect', () => {
    expect(draw(2, 3)).toEqual(draw(2, 3));
  });

  it('varies with the pad index (seeded wear)', () => {
    expect(draw(1, 0)).not.toEqual(draw(1, 1));
  });

  it('draws the fire coal glow (ellipses) only on stage 1', () => {
    expect(count(draw(1), 'fillEllipse')).toBe(3);
    expect(count(draw(4), 'fillEllipse')).toBe(0);
  });

  it('draws water ripples as strokeEllipse and air scratches as lineBetween', () => {
    expect(count(draw(2), 'strokeEllipse')).toBe(3);
    expect(count(draw(4), 'strokeEllipse')).toBe(0);
    expect(count(draw(4), 'lineBetween')).toBeGreaterThanOrEqual(9 + 8);
  });

  it('falls back to the fire palette (stain colour) for an unknown stage', () => {
    expect(draw(7).find((c) => c.name === 'fillStyle')?.args[0]).toBe(draw(1).find((c) => c.name === 'fillStyle')?.args[0]);
  });

  it('adds the black and white high-contrast frames only when asked', () => {
    expect(count(draw(1, 0, false), 'strokeRect')).toBe(0);
    const hc = draw(1, 0, true);
    expect(count(hc, 'strokeRect')).toBe(2);
    expect(hc.filter((c) => c.name === 'lineStyle').slice(-2).map((c) => c.args[1])).toEqual([0x000000, 0xffffff]);
  });

  it.each([1, 2, 4])('stage %i rune is a dark halo under a bright thick line (qa-r40)', (stage) => {
    const ls = draw(stage).filter((c) => c.name === 'lineStyle');
    const halo = ls.findIndex((c) => c.args[0] === RUNE_HALO.width && c.args[1] === RUNE_HALO.color);
    expect(halo).toBeGreaterThanOrEqual(0);
    expect(ls[halo + 1]?.args[0]).toBe(RUNE_LINE.width);
    expect(ls[halo + 1]?.args[2]).toBeGreaterThanOrEqual(0.9);
  });
});
