import { describe, expect, it } from 'vitest';
import { TAG_OUT_TICKS, tagOutPose } from './tag-out-fx';

describe('tag-out stinger pose', () => {
  it('starts visible, in place', () => {
    const p = tagOutPose(0, 100, -1, false);
    expect(p.alpha).toBe(0.6);
    expect(Math.abs(p.dx)).toBe(0);
  });
  it('slides towards its side and fades', () => {
    const a = tagOutPose(5, 100, -1, false);
    const b = tagOutPose(15, 100, -1, false);
    expect(a.dx).toBeLessThan(0);
    expect(b.dx).toBeLessThan(a.dx);
    expect(b.alpha).toBeLessThan(a.alpha);
    expect(tagOutPose(5, 100, 1, false).dx).toBeGreaterThan(0);
  });
  it('ends at TAG_OUT_TICKS', () => {
    expect(tagOutPose(TAG_OUT_TICKS - 1, 100, 1, false).alpha).toBeGreaterThan(0);
    expect(tagOutPose(TAG_OUT_TICKS, 100, 1, false)).toEqual({ alpha: 0, dx: 0 });
    expect(tagOutPose(-1, 100, 1, false).alpha).toBe(0);
  });
  it('reduced motion fades without sliding', () => {
    for (let t = 0; t < TAG_OUT_TICKS; t++) expect(tagOutPose(t, 100, -1, true).dx).toBe(0);
    expect(tagOutPose(10, 100, -1, true).alpha).toBeCloseTo(0.3);
  });
});
