import { describe, expect, it } from 'vitest';
import {
  POSE_MS, PoseKind, STRIDE_PX, TAG_IN_MIN_ALPHA, applyPose, breathe, easeOutBack, easeOutCubic, follow, headingOf, koFall,
  lerpAngle, leanFor, resetPose, shortestArc, tagInAlpha, walkFrame,
} from './pose-math';
import type { Pose } from './pose-math';

const fresh = (): Pose => resetPose({ sx: 0, sy: 0, rot: 0, ox: 0, oy: 0, alpha: 0 });

describe('pose-math exact values (1218bk)', () => {
  it('walk frames, arcs, headings and leans are exact', () => {
    expect(walkFrame(0, 4)).toBe(0);
    expect(walkFrame(STRIDE_PX - 1, 4)).toBe(0);
    expect(walkFrame(STRIDE_PX, 4)).toBe(1);
    expect(walkFrame(STRIDE_PX * 4, 4)).toBe(0);
    expect(walkFrame(999, 0)).toBe(0);
    expect(shortestArc(350, 10)).toBe(20);
    expect(shortestArc(10, 350)).toBe(-20);
    expect(shortestArc(0, 180)).toBe(-180);
    expect(lerpAngle(350, 10, 0.5)).toBe(360);
    expect([headingOf(1, 0), headingOf(1, -1), headingOf(0, -1), headingOf(-1, -1)]).toEqual([0, 1, 2, 3]);
    expect([headingOf(-1, 0), headingOf(-1, 1), headingOf(0, 1), headingOf(1, 1), headingOf(0, 0)]).toEqual([4, 5, 6, 7, -1]);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(leanFor)).toEqual([4, 7, 0, -7, -4, -7, 0, 7]);
  });

  it('easing and follow curves hit their known points', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBe(0.875);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(7)).toBe(1);
    expect(easeOutCubic(-3)).toBe(0);
    expect(easeOutBack(0)).toBeCloseTo(0, 12);
    expect(easeOutBack(1)).toBe(1);
    expect(follow(0, 60)).toBe(0);
    expect(follow(60, 60)).toBeCloseTo(1 - Math.exp(-1), 12);
    expect(tagInAlpha(0)).toBe(TAG_IN_MIN_ALPHA);
    expect(tagInAlpha(1)).toBe(1);
    expect(tagInAlpha(0.5)).toBeCloseTo(TAG_IN_MIN_ALPHA + (1 - TAG_IN_MIN_ALPHA) * 0.875, 12);
  });

  it('dash, hurt and victory poses at known ages are exact, and edges add nothing', () => {
    const dash = fresh();
    applyPose(dash, PoseKind.dash, (POSE_MS[PoseKind.dash] ?? 0) / 2, 1, 0, false);
    expect(dash).toEqual({ sx: 1.25, sy: 0.86, rot: 5, ox: 0, oy: 0, alpha: 1 });

    const hurt = fresh();
    applyPose(hurt, PoseKind.hurt, (POSE_MS[PoseKind.hurt] ?? 0) / 2, 1, 1, false);
    expect(hurt.rot).toBeCloseTo(-1.75, 12);
    expect(hurt.sy).toBeCloseTo(0.9, 12);
    expect(hurt.sx).toBeCloseTo(1.08, 12);
    expect(hurt.ox).toBeCloseTo(-2, 12);

    const hop = fresh();
    applyPose(hop, PoseKind.victory, (POSE_MS[PoseKind.victory] ?? 0) / 4, 1, 0, false);
    expect(hop.oy).toBeCloseTo(-18, 12);
    expect(hop.sy).toBeCloseTo(1.08, 12);

    for (const [kind, age, reduced] of [[PoseKind.none, 10, false], [PoseKind.dash, POSE_MS[PoseKind.dash] ?? 0, false], [PoseKind.dash, 50, true]] as const) {
      const p = fresh();
      applyPose(p, kind, age, 1, 1, reduced);
      expect(p).toEqual({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 });
    }
  });

  it('KO fall and breathing are exact', () => {
    const f = fresh();
    koFall(f, 0.8, 1, false);
    expect(f.alpha).toBeCloseTo(0.5, 12);
    expect(f.rot).toBeCloseTo(80 * (1 - 0.2 ** 3), 12);
    expect(f.oy).toBeCloseTo(14 * (1 - 0.2 ** 3), 12);
    const end = fresh();
    koFall(end, 1, -1, false);
    expect(end).toEqual({ sx: 1, sy: 1, rot: -80, ox: 0, oy: 14, alpha: 0 });
    const red = fresh();
    koFall(red, 0.5, 1, true);
    expect(red).toEqual({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 });
    const still = fresh();
    breathe(still, 0, 1);
    expect(still.sy).toBe(1);
    expect(still.sx).toBe(1);
    const peak = fresh();
    breathe(peak, 600, 1);
    expect(peak.sy).toBeCloseTo(1.014, 12);
    expect(peak.sx).toBeCloseTo(0.993, 12);
  });
});
