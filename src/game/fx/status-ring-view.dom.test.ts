import type Phaser from 'phaser';
import type { RenderCharacter, RenderView } from '@core/index';
import { describe, expect, it } from 'vitest';
import { mountStatusRingView, statusRingDrawn, statusRingState } from './status-ring-view';

function chain(depths: number[], destroyed: number[], tints: number[] = [], strokes = { n: 0 }): Record<string, unknown> {
  const idx = depths.length;
  depths.push(0);
  const self: Record<string, unknown> = new Proxy({}, {
    get: (_t, k: string) => {
      if (k === 'setDepth') return (d: number) => { depths[idx] = d; return self; };
      if (k === 'destroy') return () => { destroyed.push(idx); };
      if (k === 'setTint') return (c: number) => { tints.push(c); return self; };
      if (k === 'strokePoints') return () => { strokes.n++; return self; };
      return () => self;
    },
  });
  return self;
}

function setup(statuses: Record<number, number[]>, flags = 0, floor?: { stage: number; textured: boolean; round?: number }) {
  const tints: number[] = [];
  const depths: number[] = [];
  const destroyed: number[] = [];
  const strokes = { n: 0 };
  const handlers = new Map<string, () => void>();
  const scene = {
    add: { graphics: () => chain(depths, destroyed, tints, strokes), image: () => chain(depths, destroyed, tints) },
    textures: { exists: () => floor?.textured === true },
    load: { on: () => scene.load, off: () => scene.load, once: () => scene.load, image: () => scene.load, isLoading: () => true, start: () => scene.load },
    events: {
      on: (n: string, f: () => void) => { handlers.set(n, f); return scene.events; },
      once: (n: string, f: () => void) => { handlers.set(n, f); return scene.events; },
      off: () => scene.events,
    },
  };
  const view = {
    tick: 200,
    arcade: () => (floor ? { stage: floor.stage, round: floor.round ?? 1 } : undefined),
    forEachCharacter: (f: (c: RenderCharacter) => void) => {
      for (const id of [0, 1]) f({ id, flags, x: 300 + id * 500, y: 300, w: 80, h: 160, element: 'fire' } as unknown as RenderCharacter);
    },
    forEachStatus: (id: number, f: (s: { id: number; startTick: number; expireTick: number }) => void) => {
      for (const s of statuses[id] ?? []) f({ id: s, startTick: 190, expireTick: 400 });
    },
  } as unknown as RenderView;
  const s = scene as unknown as Phaser.Scene;
  mountStatusRingView(s, view, () => false, () => false);
  return { s, depths, destroyed, tints, strokes, draw: () => handlers.get('postupdate')?.(), shut: () => handlers.get('shutdown')?.() };
}

describe('status ring view', () => {
  it('layers back under the hero and front over it, and lists only ring statuses', () => {
    const t = setup({ 0: [1, 2, 3, 5, 8], 1: [6, 7, 9, 10] });
    t.draw();
    expect(t.depths.length).toBe(3);
    expect(t.depths[0]).toBe(-0.2);
    expect(t.depths[1]).toBe(6.15);
    expect(t.depths[2]).toBeCloseTo(6.2);
    const rings = statusRingState(t.s)?.rings ?? [];
    expect(rings.map((r) => r.status).sort((a, b) => a - b)).toEqual([5, 9, 10]);
    expect(rings.filter((r) => r.id === 1).length).toBe(2);
  });

  it('draws nothing for benched or dead heroes', () => {
    for (const flags of [16, 32]) {
      const t = setup({ 0: [5], 1: [10] }, flags);
      t.draw();
      expect(statusRingState(t.s)?.rings).toEqual([]);
    }
  });

  it('tears down on shutdown', () => {
    const t = setup({ 0: [5] });
    t.draw();
    t.shut();
    expect(statusRingState(t.s)).toBeUndefined();
    expect(t.destroyed.length).toBe(t.depths.length);
    expect([...t.destroyed].sort((a, b) => a - b)).toEqual([0, 1, 2]);
  });

  it('marks only the two stacked statuses as drawn, so a third keeps its body loop', () => {
    const t = setup({ 0: [10, 9, 6] });
    t.draw();
    expect([...(statusRingDrawn(t.s) ?? [])].sort()).toEqual(['0:10', '0:9']);
    expect(statusRingState(t.s)?.rings.map((r) => r.scale)).toEqual([1, 0.8]);
    t.shut();
    expect(statusRingDrawn(t.s)).toBeUndefined();
  });
  it('lists the rings of both heroes together, then clears them once the statuses are gone (was status-ring.spec.ts state test)', () => {
    const live: Record<number, number[]> = { 0: [10, 5], 1: [7, 9] };
    const t = setup(live);
    t.draw();
    const rings = statusRingState(t.s)?.rings ?? [];
    expect(rings.filter((r) => r.id === 1).map((r) => r.status).sort((a, b) => a - b)).toEqual([7, 9]);
    expect(rings.filter((r) => r.id === 0).map((r) => r.status).sort((a, b) => a - b)).toEqual([5, 10]);
    expect(rings.every((r) => [5, 6, 7, 9, 10].includes(r.status))).toBe(true);
    live[0] = [];
    live[1] = [];
    t.draw();
    expect(statusRingState(t.s)?.rings).toEqual([]);
    expect(statusRingDrawn(t.s)).toEqual(new Set());
  });

  it('stacks slow and tide on one hero as two rings, tide outside', () => {
    const t = setup({ 1: [6, 9] });
    t.draw();
    const rings = statusRingState(t.s)?.rings ?? [];
    expect(rings.map((r) => [r.status, r.scale])).toEqual([[9, 1], [6, 0.8]]);
  });
  it('tints the slow plate amber only on the water floor (stage 2), not on air (was the water-slow e2e)', () => {
    const water = setup({ 0: [6] }, 0, { stage: 2, textured: true });
    water.draw();
    expect(water.tints).toContain(0xb4b08c);
    const air = setup({ 0: [6] }, 0, { stage: 4, textured: true });
    air.draw();
    expect(air.tints).not.toContain(0xb4b08c);
  });

  it('draws no shrinking ring in a new round for a status the round reset took, but does for one that ends in the round', () => {
    const live: Record<number, number[]> = { 0: [5] };
    const floor = { stage: 4, textured: false, round: 1 };
    const t = setup(live, 0, floor);
    const strokesNow = (): number => { t.strokes.n = 0; t.draw(); return t.strokes.n; };
    expect(strokesNow()).toBeGreaterThan(0);
    live[0] = [];
    expect(strokesNow()).toBeGreaterThan(0); // ended in the round: it shrinks away
    live[0] = [5];
    t.draw();
    live[0] = [];
    floor.round = 2;
    expect(strokesNow()).toBe(0);
  });
});
