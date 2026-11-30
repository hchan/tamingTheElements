import { describe, expect, it } from 'vitest';
import { MARKER_TICKS } from './bench-support-markers';
import { BenchSupportFeed } from './bench-support-feed';
import type { RawBenchSupport } from './bench-support-events';

const raw = (effect: string, value: number, tick = 100, team = 0, benchSlot = 1): RawBenchSupport => ({ tick, team, benchSlot, effect, value });

describe('BenchSupportFeed', () => {
  it('places markers on the right team and slot', () => {
    const f = new BenchSupportFeed();
    f.push([raw('heal', 20, 100, 1, 3), raw('boost', 10, 100, 0, 2)]);
    const g = f.markers(105, false);
    expect(g[1]?.[3]?.map((m) => m.shape)).toEqual(['heart']);
    expect(g[0]?.[2]?.map((m) => m.label)).toEqual(['+10%']);
    expect(g[0]?.[1]).toEqual([]);
    expect(g).toHaveLength(2);
    expect(g[0]).toHaveLength(4);
  });
  it('accumulates pushes across frames and expires them', () => {
    const f = new BenchSupportFeed();
    f.push([raw('heal', 10, 100)]);
    f.push([raw('heal', 5, 110)]);
    expect(f.markers(112, true)[0]?.[1]?.[0]?.label).toBe('15');
    expect(f.markers(100 + MARKER_TICKS, true)[0]?.[1]?.[0]?.label).toBe('5');
    expect(f.markers(110 + MARKER_TICKS, true)[0]?.[1]).toEqual([]);
    expect(f.size).toBe(0);
  });
  it('drops junk events and future events after a tick rewind', () => {
    const f = new BenchSupportFeed();
    f.push([raw('nope', 5), raw('heal', 0), raw('heal', 5, 100, 0, -1), raw('heal', 5, 500)]);
    expect(f.size).toBe(1);
    expect(f.markers(100, false)[0]?.[1]).toEqual([]);
    expect(f.size).toBe(0);
  });
  it('reduced motion gives static markers', () => {
    const f = new BenchSupportFeed();
    f.push([raw('cleanse', 2, 100)]);
    expect(f.markers(100, true)[0]?.[1]?.[0]).toMatchObject({ alpha: 1, scale: 1, shape: 'drop' });
  });
});
