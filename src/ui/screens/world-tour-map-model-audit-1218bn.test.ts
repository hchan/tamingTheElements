import { describe, expect, it } from 'vitest';
import { worldTourMap } from './world-tour-map-model';

const LOC = ['water', 'fire', 'water', 'void'];

describe('worldTourMap audit', () => {
  it('maps each path step to an exact status around the current stage', () => {
    const m = worldTourMap(LOC, 1, false);
    expect(m.path).toEqual([
      { stage: 0, element: 'water', status: 'cleared', boss: false },
      { stage: 1, element: 'fire', status: 'current', boss: false },
      { stage: 2, element: 'water', status: 'locked', boss: false },
      { stage: 3, element: 'void', status: 'locked', boss: true },
    ]);
  });

  it('won clears every step, has no next stage and zero stages to boss', () => {
    const m = worldTourMap(LOC, 1, true);
    expect(m.path.map((p) => p.status)).toEqual(['cleared', 'cleared', 'cleared', 'cleared']);
    expect(m.nextStage).toBeNull();
    expect(m.stagesToBoss).toBe(0);
    expect(m.regions.map((r) => r.status)).toEqual(['cleared', 'cleared', 'cleared']);
  });

  it('region rollup: partial, current beats partial, cleared counts', () => {
    const partial = worldTourMap(LOC, 1, false).regions;
    expect(partial[0]).toEqual({ element: 'water', stages: [0, 2], cleared: 1, status: 'partial', boss: false });
    expect(partial[1]).toMatchObject({ element: 'fire', cleared: 0, status: 'current' });
    const cur = worldTourMap(LOC, 2, false).regions;
    expect(cur[0]).toMatchObject({ cleared: 1, status: 'current' });
    expect(cur[1]).toMatchObject({ cleared: 1, status: 'cleared' });
    expect(cur[2]).toEqual({ element: 'void', stages: [3], cleared: 0, status: 'locked', boss: true });
  });

  it('stagesToBoss counts remaining stages and is 0 at the boss or past the end', () => {
    expect(worldTourMap(LOC, 0, false).stagesToBoss).toBe(3);
    expect(worldTourMap(LOC, 3, false)).toMatchObject({ stagesToBoss: 0, nextStage: 3 });
    expect(worldTourMap(LOC, 9, false)).toMatchObject({ stagesToBoss: 0, nextStage: null });
  });
});
