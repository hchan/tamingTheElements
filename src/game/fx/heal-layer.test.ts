import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { HEAL_MOTES, HEAL_TICKS, HealWatch, drawHealLayer } from './heal-fx';

const box = { cx: 100, by: 50, w: 40, h: 80 };

function stub(): { g: Phaser.GameObjects.Graphics; calls: string[] } {
  const calls: string[] = [];
  const rec = (name: string) => (): unknown => {
    calls.push(name);
    return g;
  };
  const g = { lineStyle: rec('lineStyle'), strokeEllipse: rec('strokeEllipse'), fillStyle: rec('fillStyle'), fillRect: rec('fillRect') };
  return { g: g as unknown as Phaser.GameObjects.Graphics, calls };
}

describe('drawHealLayer', () => {
  it('draws nothing with no heal and no hold', () => {
    const { g, calls } = stub();
    const watch = new HealWatch();
    drawHealLayer(g, watch, 3, 10, false, box, false, false);
    expect(calls).toEqual([]);
    expect(watch.drawn).toEqual({ pulses: 0, motes: 0, rims: 0 });
  });

  it('draws the pulse ring and motes while a heal is active', () => {
    const { g, calls } = stub();
    const watch = new HealWatch();
    watch.observe(3, 50, false, 0);
    expect(watch.observe(3, 60, false, 100)).toBe(10);
    drawHealLayer(g, watch, 3, 105, false, box, false, false);
    expect(calls).toContain('strokeEllipse');
    expect(calls.filter((c) => c === 'fillRect')).toHaveLength(HEAL_MOTES);
    expect(watch.drawn).toEqual({ pulses: 1, motes: HEAL_MOTES, rims: 0 });
  });

  it('draws nothing again once the pulse has run its ticks', () => {
    const { g, calls } = stub();
    const watch = new HealWatch();
    watch.observe(3, 50, false, 0);
    watch.observe(3, 60, false, 100);
    drawHealLayer(g, watch, 3, 100 + HEAL_TICKS, false, box, false, false);
    expect(calls).toEqual([]);
  });

  it('adds the frozen rim when held, with or without a heal', () => {
    const { g, calls } = stub();
    const watch = new HealWatch();
    drawHealLayer(g, watch, 3, 10, true, box, false, false);
    expect(calls.filter((c) => c === 'strokeEllipse')).toHaveLength(1);
    expect(watch.drawn).toEqual({ pulses: 0, motes: 0, rims: 1 });
  });
});
