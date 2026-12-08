import { describe, expect, it } from 'vitest';
import { AFTERIMAGE_ALPHA, AFTERIMAGE_GAP } from './defence-fx';
import { TRAIL, TRAIL_SLOTS, createDefenceTrail } from './defence-trail';

const dots = (t: ReturnType<typeof createDefenceTrail>, id: number): number[][] => {
  const out: number[][] = [];
  t.forEachDot(id, (x, y, j) => out.push([x, y, j]));
  return out;
};

describe('defence trail', () => {
  it('grows to the cap and no further', () => {
    const t = createDefenceTrail();
    for (let tick = 0; tick < TRAIL * 3; tick++) t.sample(1, tick, 0, tick);
    expect(dots(t, 1).length).toBe(AFTERIMAGE_ALPHA.length);
  });
  it('shows no dots until enough ticks are sampled', () => {
    const t = createDefenceTrail();
    for (let tick = 0; tick < AFTERIMAGE_GAP; tick++) t.sample(1, tick, 0, tick);
    expect(dots(t, 1).length).toBe(0);
    t.sample(1, AFTERIMAGE_GAP, 0, AFTERIMAGE_GAP);
    expect(dots(t, 1).length).toBe(1);
  });
  it('a skipped tick resets the trail', () => {
    const t = createDefenceTrail();
    for (let tick = 0; tick < TRAIL; tick++) t.sample(2, tick, 0, tick);
    expect(dots(t, 2).length).toBeGreaterThan(0);
    t.sample(2, 0, 0, TRAIL + 1);
    expect(dots(t, 2).length).toBe(0);
    expect(t.live(2, TRAIL + 1)).toBe(true);
    expect(t.live(2, TRAIL)).toBe(false);
  });
  it('ignores ids at or above the slot count', () => {
    const t = createDefenceTrail();
    t.sample(TRAIL_SLOTS, 5, 5, 1);
    expect(t.live(TRAIL_SLOTS, 1)).toBe(false);
    expect(dots(t, TRAIL_SLOTS)).toEqual([]);
  });
  it('spaces dots by the gap, newest first', () => {
    const t = createDefenceTrail();
    for (let tick = 0; tick < TRAIL; tick++) t.sample(3, tick * 10, tick, tick);
    const d = dots(t, 3);
    const last = TRAIL - 1;
    expect(d[0]).toEqual([(last - AFTERIMAGE_GAP) * 10, last - AFTERIMAGE_GAP, 1]);
    expect(d[1]?.[2]).toBe(2);
    expect((d[0]?.[1] ?? 0) - (d[1]?.[1] ?? 0)).toBe(AFTERIMAGE_GAP);
  });
});
