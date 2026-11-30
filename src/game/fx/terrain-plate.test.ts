import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import type Phaser from 'phaser';
import { drawChipPlate } from './terrain-plate';

/** Chainable fake Graphics that records every call as [method, ...args]. */
function recorder(): { g: Phaser.GameObjects.Graphics; calls: unknown[][] } {
  const calls: unknown[][] = [];
  const g: unknown = new Proxy({}, {
    get: (_t, name: string) => (...args: unknown[]) => {
      calls.push([name, ...args]);
      return g;
    },
  });
  return { g: g as Phaser.GameObjects.Graphics, calls };
}

function draw(stage: number, seed = 0, hc = false, w = 60, h = 20, rim = 0xff0000): unknown[][] {
  const r = recorder();
  drawChipPlate(r.g, stage, w, h, rim, seed, hc);
  return r.calls;
}

describe('drawChipPlate', () => {
  it('is deterministic for identical inputs', () => {
    for (const stage of [1, 2, 3, 4]) expect(draw(stage, 5)).toEqual(draw(stage, 5));
  });

  it('clears first, then paints halo, slab and rim', () => {
    const calls = draw(1);
    expect(calls[0]?.[0]).toBe('clear');
    expect(calls.filter((c) => c[0] === 'fillPoints')).toHaveLength(2);
    expect(calls.filter((c) => c[0] === 'strokePoints')).toHaveLength(1);
  });

  it('varies by stage (slab colour and element detail)', () => {
    const all = [1, 2, 3, 4].map((s) => JSON.stringify(draw(s)));
    expect(new Set(all).size).toBe(4);
    const slab = (s: number): unknown => draw(s).filter((c) => c[0] === 'fillStyle')[1]?.[1];
    expect(new Set([1, 2, 3, 4].map(slab)).size).toBe(4);
  });

  it('draws the per-element detail: cracks, ripples, pebbles, grooves', () => {
    const count = (s: number, m: string): number => draw(s).filter((c) => c[0] === m).length;
    expect(count(1, 'lineBetween')).toBe(4);
    expect(count(2, 'lineBetween')).toBe(4);
    expect(count(3, 'fillCircle')).toBe(3);
    expect(count(3, 'lineBetween')).toBe(0);
    expect(count(4, 'lineBetween')).toBe(2);
  });

  it('varies by seed (per-chip jitter)', () => {
    expect(JSON.stringify(draw(1, 0))).not.toBe(JSON.stringify(draw(1, 1)));
    const outline = (seed: number): unknown => draw(1, seed).find((c) => c[0] === 'strokePoints')?.[1];
    expect(outline(0)).not.toEqual(outline(1));
  });

  it('high contrast thickens the rim line only', () => {
    const rim = (hc: boolean): unknown[] | undefined => draw(1, 0, hc).find((c) => c[0] === 'lineStyle');
    expect(rim(false)?.[1]).toBe(1.5);
    expect(rim(true)?.[1]).toBe(2);
    expect(rim(true)?.[2]).toBe(0xff0000);
    expect(draw(3, 0, true).filter((c) => c[0] === 'fillCircle')).toEqual(draw(3, 0, false).filter((c) => c[0] === 'fillCircle'));
  });

  it('unknown stage falls back to the dark slab and the air detail', () => {
    const fill = draw(9).filter((c) => c[0] === 'fillStyle')[1];
    expect(fill?.[1]).toBe(0x0e0b14);
    expect(draw(9).filter((c) => c[0] === 'lineBetween')).toHaveLength(2);
  });

  it('keeps the plate inside its box, origin bottom-centre', () => {
    const pts = draw(2).filter((c) => c[0] === 'strokePoints')[0]?.[1] as { x: number; y: number }[];
    expect(pts).toHaveLength(8);
    for (const p of pts) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(30 + 0.01);
      expect(p.y).toBeGreaterThanOrEqual(-20);
      expect(p.y).toBeLessThanOrEqual(0);
    }
  });
});
