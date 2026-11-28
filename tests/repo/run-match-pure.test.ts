import { describe, expect, it } from 'vitest';
import { IdleAgent, arcadeLevel } from '../../tools/sim/run-match-agents';
import { wilson95 } from '../../tools/sim/run-match-tournament';

describe('wilson95', () => {
  it('returns the full interval for n = 0', () => {
    expect(wilson95(0, 0)).toEqual([0, 1]);
  });
  it('is symmetric around 0.5 for half successes', () => {
    const [lo, hi] = wilson95(50, 100);
    expect(lo + hi).toBeCloseTo(1, 10);
    expect(lo).toBeLessThan(0.5);
    expect(hi).toBeGreaterThan(0.5);
  });
  it('stays within [0, 1] at the extremes', () => {
    const [l0, h0] = wilson95(0, 10);
    const [l1, h1] = wilson95(10, 10);
    expect(l0).toBe(0);
    expect(h0).toBeGreaterThan(0);
    expect(h1).toBe(1);
    expect(l1).toBeLessThan(1);
  });
  it('narrows as n grows', () => {
    const a = wilson95(5, 10);
    const b = wilson95(500, 1000);
    expect(b[1] - b[0]).toBeLessThan(a[1] - a[0]);
  });
});

describe('arcadeLevel', () => {
  it('maps levels 1-2 to easy, 3 to normal, 4+ to hard', () => {
    expect(arcadeLevel(1)).toBe(arcadeLevel(2));
    expect(arcadeLevel(3)).not.toBe(arcadeLevel(2));
    expect(arcadeLevel(4)).toBe(arcadeLevel(5));
    expect(arcadeLevel(4)).not.toBe(arcadeLevel(3));
  });
});

describe('IdleAgent', () => {
  it('keeps its id and never sends a command', () => {
    const a = new IdleAgent('idle-1');
    expect(a.id).toBe('idle-1');
    expect(a.observe()).toBe(0);
  });
});
