import { describe, expect, it } from 'vitest';
import { drawRoot, type Drawn } from './defence-draw';
import { HALF_SEGS, ROPE_GROW_TICKS, ROPE_PULSE_TICKS } from './rope-arcs';

// Moved from tests/e2e/pseudo3d-rope.spec.ts (Snag rope: grows in, half of each loop behind the body, closed at the pulse high and
// low points, reduced motion and high contrast keep both halves). Two loops of HALF_SEGS = 16 segments each, so FULL = 32.
const FULL = 32;

function gfx(): never {
  const proxy: unknown = new Proxy({}, { get: () => () => proxy });
  return proxy as never;
}
const box = { cx: 700, by: 360, w: 60, h: 120 };
/** One drawRoot call for slot 0 `age` view ticks after the root began (the first call at age 0 records the start). */
function frameAt(since: Float64Array, age: number, reduced: boolean, hc: boolean): Drawn {
  const d: Drawn = { ghosts: 0, trails: 0, shields: 0, roots: 0, bars: [], nBars: 0, projectiles: 0, rootBack: 0, rootFront: 0, frosts: 0 };
  drawRoot(gfx(), gfx(), since, 0, true, 100 + age, box, reduced, hc, d);
  return d;
}

describe('Snag rope journey (drawRoot)', () => {
  it('constants: 16 segments per half, 8 growth ticks, a 100 tick pulse', () => {
    expect([HALF_SEGS, ROPE_GROW_TICKS, ROPE_PULSE_TICKS]).toEqual([16, 8, 100]);
  });

  it('both halves reveal in step, start under FULL and are closed once grown', () => {
    const since = new Float64Array([-1]);
    expect(frameAt(since, 0, false, false).rootBack).toBe(0);
    let last = 0;
    for (let age = 1; age <= 8; age++) {
      const d = frameAt(since, age, false, false);
      expect(d.rootBack).toBe(d.rootFront);
      expect(d.rootBack).toBeGreaterThanOrEqual(last);
      last = d.rootBack;
    }
    // grow = age / 8: loop 0 closes by age 4 (16 segments), loop 1 follows (age 7: ceil(16 * 0.75) = 12 more).
    expect(frameAt(since, 2, false, false).rootBack).toBe(8);
    expect(frameAt(since, 4, false, false).rootBack).toBe(16);
    expect(frameAt(since, 7, false, false).rootBack).toBe(28);
    expect(frameAt(since, 8, false, false).rootBack).toBe(FULL);
  });

  it('is still fully closed at the pulse high point (age 18) and low point (age 58)', () => {
    const since = new Float64Array([-1]);
    frameAt(since, 0, false, false);
    for (const age of [18, 58]) {
      const d = frameAt(since, age, false, false);
      expect([d.roots, d.rootBack, d.rootFront]).toEqual([1, FULL, FULL]);
    }
  });

  it('high contrast alone (motion allowed) keeps both closed halves', () => {
    const since = new Float64Array([-1]);
    frameAt(since, 0, false, true);
    const d = frameAt(since, 30, false, true);
    expect([d.rootBack, d.rootFront]).toEqual([FULL, FULL]);
  });

  it('reduced motion shows the closed wraps on the first rooted tick', () => {
    const d = frameAt(new Float64Array([-1]), 0, true, false);
    expect([d.roots, d.rootBack, d.rootFront]).toEqual([1, FULL, FULL]);
  });
});
