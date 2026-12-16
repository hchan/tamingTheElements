import { describe, expect, it } from 'vitest';
import { worldTourMap } from './world-tour-map-model';

const LOC = ['water', 'fire', 'air', 'earth', 'fire', 'water', 'fire', 'air', 'void'];

describe('worldTourMap', () => {
  it('groups stages into element regions in first-visit order, boss last', () => {
    const m = worldTourMap(LOC, 0, false);
    expect(m.regions.map((r) => r.element)).toEqual(['water', 'fire', 'air', 'earth', 'void']);
    expect(m.regions.find((r) => r.element === 'fire')?.stages).toEqual([1, 4, 6]);
    expect(m.regions.filter((r) => r.boss).map((r) => r.element)).toEqual(['void']);
  });

  it('path runs stage by stage to the boss with states', () => {
    const m = worldTourMap(LOC, 4, false);
    expect(m.path).toHaveLength(9);
    expect(m.path[3]?.status).toBe('cleared');
    expect(m.path[4]?.status).toBe('current');
    expect(m.path[5]?.status).toBe('locked');
    expect(m.path[8]?.boss).toBe(true);
    expect(m.stagesToBoss).toBe(4);
    expect(m.nextStage).toBe(4);
  });

  it('region status: cleared only when every visit is cleared, partial when mixed, current wins', () => {
    const m = worldTourMap(LOC, 4, false);
    const by = (e: string) => m.regions.find((r) => r.element === e);
    expect(by('water')).toMatchObject({ cleared: 1, status: 'partial' });
    expect(by('air')?.status).toBe('partial');
    expect(by('earth')?.status).toBe('cleared');
    expect(by('fire')).toMatchObject({ cleared: 1, status: 'current' });
  });

  it('won clears everything and leaves no next stage', () => {
    const m = worldTourMap(LOC, 8, true);
    expect(m.regions.length).toBeGreaterThan(1);
    expect(m.regions.every((r) => r.status === 'cleared')).toBe(true);
    expect(m.nextStage).toBeNull();
    expect(m.stagesToBoss).toBe(0);
  });

  it('boss next means zero stages to boss', () => {
    expect(worldTourMap(LOC, 8, false).stagesToBoss).toBe(0);
  });
});
