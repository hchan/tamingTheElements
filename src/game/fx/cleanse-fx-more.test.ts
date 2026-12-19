import { describe, expect, it } from 'vitest';
import { CLEANSE_TICKS, CleanseFx, CleanseShape, cleanseFade, cleanseParts, parts } from './cleanse-fx';

const box = { x: 100, y: 200, w: 60, h: 80 };

const shapeCount = (element: 'water' | 'fire' | 'earth' | 'air', age: number, shape: number): number => {
  const n = cleanseParts(element, box, age, false, 1);
  return parts.slice(0, n).filter((p) => p.shape === shape).length;
};

describe('cleanse-fx fade curve', () => {
  it('fades in over the first tenth and out over the last quarter, with exact values', () => {
    expect(cleanseFade(2, false)).toBeCloseTo(2 / CLEANSE_TICKS / 0.1, 6);
    expect(cleanseFade(40, false)).toBeCloseTo((4 / CLEANSE_TICKS) / 0.25, 6);
    expect(cleanseFade(CLEANSE_TICKS - 1, true)).toBeCloseTo((1 / CLEANSE_TICKS) / 0.3, 6);
  });
});

describe('cleanse-fx scene composition', () => {
  it('fire throws five flames, ten embers and six ash shards', () => {
    expect(shapeCount('fire', 20, CleanseShape.flame)).toBe(5);
    expect(shapeCount('fire', 20, CleanseShape.mote)).toBe(10);
    expect(shapeCount('fire', 20, CleanseShape.shard)).toBe(6);
  });

  it('air sweeps three streaks of six segments plus eight flecks', () => {
    expect(shapeCount('air', 20, CleanseShape.line)).toBe(18);
    expect(shapeCount('air', 20, CleanseShape.mote)).toBe(8);
  });

  it('earth cracks (three lines) only between 35 and 70 percent of the scene', () => {
    expect(shapeCount('earth', 28, CleanseShape.line)).toBe(3);
    expect(shapeCount('earth', 20, CleanseShape.line)).toBe(3);
    expect(shapeCount('earth', 10, CleanseShape.line)).toBe(0);
    expect(shapeCount('earth', 32, CleanseShape.line)).toBe(0);
    expect(shapeCount('earth', 20, CleanseShape.shard)).toBe(6);
  });

  it('the water drop lands 2 px below the hero box top once it has fallen', () => {
    cleanseParts('water', box, 14, false, 1);
    expect(parts[0]?.shape).toBe(CleanseShape.drop);
    expect(parts[0]?.y).toBeCloseTo(box.y - 30 + 32, 6);
    expect(parts[0]?.x).toBe(box.x + box.w / 2);
  });
});

describe('CleanseFx prune boundary', () => {
  it('keeps an effect born exactly now and drops one born in the future', () => {
    const f = new CleanseFx();
    f.start(1, 'fire', 50);
    f.prune(50);
    expect(f.live).toHaveLength(1);
    f.prune(49);
    expect(f.live).toHaveLength(0);
  });
});
