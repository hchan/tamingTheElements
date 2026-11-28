import { describe, expect, it } from 'vitest';
import { formatDeltas, type RaceDelta } from '../../tools/sim/balance';
import { perMinute, type MoveUsage } from '../../tools/sim/ability-usage';
import { BUCKET_EDGES, bucketLabel, bucketOf } from '../../tools/sim/range-probe';

describe('range-probe buckets', () => {
  it('bucketOf uses exclusive upper edges and an open last bucket', () => {
    expect(bucketOf(0)).toBe(0);
    expect(bucketOf(59.9)).toBe(0);
    expect(bucketOf(60)).toBe(1);
    expect(bucketOf(639)).toBe(BUCKET_EDGES.length - 1);
    expect(bucketOf(640)).toBe(BUCKET_EDGES.length);
    expect(bucketOf(99999)).toBe(BUCKET_EDGES.length);
  });
  it('bucketLabel spans edge to edge and ends with inf', () => {
    expect(bucketLabel(0)).toBe('0-60');
    expect(bucketLabel(1)).toBe('60-120');
    expect(bucketLabel(BUCKET_EDGES.length)).toBe('640-inf');
  });
});

describe('ability-usage perMinute', () => {
  const m = { race: 'x', matches: 1, ticks: 0, dashes: 0, parries: 0, guards: 0, weather: 0, charges: 0 } as MoveUsage;
  it('is 0 with no ticks', () => {
    expect(perMinute(m, 5)).toBe(0);
  });
  it('scales linearly with count and inversely with ticks', () => {
    const a = perMinute({ ...m, ticks: 3000 }, 3);
    expect(a).toBeGreaterThan(0);
    expect(perMinute({ ...m, ticks: 3000 }, 6)).toBeCloseTo(a * 2, 9);
    expect(perMinute({ ...m, ticks: 6000 }, 3)).toBeCloseTo(a / 2, 9);
  });
});

describe('balance formatDeltas', () => {
  const rows: RaceDelta[] = [
    { race: 'fire', baseline: 0.5, current: 0.52, delta: 0.02, exceeds: false },
    { race: 'water', baseline: 0.5, current: 0.4, delta: -0.1, exceeds: true },
    { race: 'ghost', baseline: Number.NaN, current: 0.5, delta: Number.NaN, exceeds: true },
  ];
  const lines = formatDeltas(rows, 0.05).split('\n');
  it('has a header naming the tolerance and one line per race', () => {
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('tolerance 5.0pp');
  });
  it('formats signed pp, FAIL marks and n/a for missing races', () => {
    expect(lines[1]).toContain('+2.0pp');
    expect(lines[1]).not.toContain('FAIL');
    expect(lines[2]).toContain('-10.0pp');
    expect(lines[2]).toContain('FAIL');
    expect(lines[3]).toContain('n/a');
  });
});
