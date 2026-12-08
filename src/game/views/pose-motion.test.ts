import { describe, expect, it } from 'vitest';
import { abilityMotion, edgeSquash, STRIKE_MS, STRIKE_PUSH_PX, type MotionInput } from './pose-motion';
import { resetPose, type Pose } from './pose-math';

const idle = (over: Partial<MotionInput> = {}): MotionInput => ({
  fxMs: 1000,
  reduced: false,
  settleAt: -1e9,
  lunging: false,
  squeezeAt: -1e9,
  squeezeDir: 1,
  strikeAt: -1e9,
  strikeDir: 1,
  ...over,
});
const fresh = (): Pose => resetPose({ sx: 0, sy: 0, rot: 0, ox: 0, oy: 0, alpha: 0 });

describe('abilityMotion', () => {
  it('leaves the pose untouched with no active smoothing', () => {
    const p = fresh();
    expect(abilityMotion(p, idle(), 0, 0, 0, 20)).toBe(false);
    expect(p).toEqual(resetPose({ sx: 0, sy: 0, rot: 0, ox: 0, oy: 0, alpha: 0 }));
  });

  it('squashes during settle and not once it has elapsed', () => {
    const during = fresh();
    abilityMotion(during, idle({ settleAt: 1000 - 60 }), 0, 0, 0, 20);
    expect(during.sx).not.toBe(1);
    const after = fresh();
    abilityMotion(after, idle({ settleAt: 1000 - 300 }), 0, 0, 0, 20);
    expect(after.sx).toBe(1);
  });

  it('reduced motion disables settle, lunge and squeeze', () => {
    const p = fresh();
    const trail = abilityMotion(p, idle({ reduced: true, settleAt: 990, lunging: true, squeezeAt: 990 }), 50, 0, 50, 20);
    expect(trail).toBe(false);
    expect(p).toEqual(fresh());
  });

  it('lunge stretches along the dominant axis and swaps it for vertical motion', () => {
    const h = fresh();
    expect(abilityMotion(h, idle({ lunging: true }), 20, 1, 20, 20)).toBe(true);
    expect(h.sx).toBeGreaterThan(1);
    expect(h.sy).toBeLessThan(1);
    const v = fresh();
    abilityMotion(v, idle({ lunging: true }), 1, 20, 20, 20);
    expect(v.sy).toBeGreaterThan(1);
    expect(v.sx).toBeLessThan(1);
  });

  it('lunge with zero dt has no speed and no trail', () => {
    expect(abilityMotion(fresh(), idle({ lunging: true }), 5, 0, 5, 0)).toBe(false);
  });

  it('squeeze pulls the body toward squeezeDir at mid-bell', () => {
    const p = fresh();
    abilityMotion(p, idle({ squeezeAt: 1000 - 130, squeezeDir: -1 }), 0, 0, 0, 20);
    expect(p.ox).toBeCloseTo(-4, 5);
    expect(p.sx).toBeCloseTo(0.88, 5);
    expect(p.sy).toBeCloseTo(1.06, 5);
  });

  it('a landed hit nudges the attacker toward the foe at mid-bell, and not once over or when reduced', () => {
    const p = fresh();
    abilityMotion(p, idle({ strikeAt: 1000 - STRIKE_MS / 2, strikeDir: -1 }), 0, 0, 0, 20);
    expect(p.ox).toBeCloseTo(-STRIKE_PUSH_PX, 5);
    expect(p.sx).toBeGreaterThan(1);
    const over = fresh();
    abilityMotion(over, idle({ strikeAt: 1000 - STRIKE_MS - 1 }), 0, 0, 0, 20);
    expect(over.ox).toBe(0);
    const red = fresh();
    abilityMotion(red, idle({ strikeAt: 1000 - 60, reduced: true }), 0, 0, 0, 20);
    expect(red.ox).toBe(0);
  });
});

describe('edgeSquash', () => {
  it('crouches on start and rebounds on stop at mid-edge', () => {
    const s = fresh();
    expect(edgeSquash(s, 1, 50)).toBe(true);
    expect(s.sy).toBeCloseTo(0.94, 5);
    const e = fresh();
    expect(edgeSquash(e, 2, 85)).toBe(true);
    expect(e.sy).toBeCloseTo(1.035, 5);
    expect(e.sx).toBeCloseTo(0.98, 5);
  });

  it('returns false and leaves the pose once the edge is over', () => {
    const a = fresh();
    expect(edgeSquash(a, 1, 100)).toBe(false);
    expect(edgeSquash(a, 2, 170)).toBe(false);
    expect(a).toEqual(fresh());
  });
});
