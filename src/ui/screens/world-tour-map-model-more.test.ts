import { describe, expect, it } from 'vitest';
import { worldTourMap } from './world-tour-map-model';

describe('worldTourMap edges', () => {
  it('a region sharing its element with the boss stage is flagged as boss region', () => {
    const m = worldTourMap(['fire', 'water', 'fire'], 0, false);
    expect(m.regions.map((r) => [r.element, r.boss])).toEqual([['fire', true], ['water', false]]);
    expect(m.regions[0]?.stages).toEqual([0, 2]);
  });

  it('a single-stage tour is just the boss', () => {
    const m = worldTourMap(['void'], 0, false);
    expect(m.path).toEqual([{ stage: 0, element: 'void', status: 'current', boss: true }]);
    expect(m.stagesToBoss).toBe(0);
    expect(m.nextStage).toBe(0);
  });

  it('only the last path step is a boss', () => {
    const m = worldTourMap(['a', 'b', 'c', 'd'], 1, false);
    expect(m.path.map((p) => p.boss)).toEqual([false, false, false, true]);
    expect(m.path.map((p) => p.status)).toEqual(['cleared', 'current', 'locked', 'locked']);
    expect(m.stagesToBoss).toBe(2);
  });

  it('won with a stale stage index still clears all and has no next stage', () => {
    const m = worldTourMap(['a', 'b', 'c'], 0, true);
    expect(m.path.every((p) => p.status === 'cleared')).toBe(true);
    expect(m.nextStage).toBeNull();
    expect(m.stagesToBoss).toBe(0);
  });

  it('a stage index past the end leaves everything cleared with no next stage', () => {
    const m = worldTourMap(['a', 'b'], 5, false);
    expect(m.path.map((p) => p.status)).toEqual(['cleared', 'cleared']);
    expect(m.nextStage).toBeNull();
    expect(m.stagesToBoss).toBe(0);
  });

  it('a fully locked repeated region is locked, and two cleared of three is partial', () => {
    const m = worldTourMap(['x', 'y', 'x', 'x', 'z'], 1, false);
    expect(m.regions.find((r) => r.element === 'x')).toMatchObject({ cleared: 1, status: 'partial', stages: [0, 2, 3] });
    const n = worldTourMap(['x', 'y', 'z'], 1, false);
    expect(n.regions.find((r) => r.element === 'z')).toMatchObject({ cleared: 0, status: 'locked' });
    const k = worldTourMap(['x', 'x', 'x', 'y'], 2, false);
    expect(k.regions.find((r) => r.element === 'x')).toMatchObject({ cleared: 2, status: 'current' });
  });

  it('empty locations give an empty map', () => {
    expect(worldTourMap([], 0, false)).toEqual({ regions: [], path: [], stagesToBoss: 0, nextStage: null });
  });
});
