import { describe, expect, it } from 'vitest';
import { LEECH_JOINTS, LEECH_STATIC_T, leechPose, paintBrineLeech, type LeechState } from './brine-leech-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1): TrapPhase => ({ arm, t, urgency: 0 });
const span = (xs: readonly number[]): number => Math.max(...xs) - Math.min(...xs);

describe('leechPose', () => {
  it('has one joint per spine point and the head leads at +x', () => {
    const p = leechPose('idle', ph(0.4));
    expect(p.xs).toHaveLength(LEECH_JOINTS);
    expect(p.xs[LEECH_JOINTS - 1]).toBeGreaterThan(p.xs[0] ?? 0);
  });

  it('cast grows with arm', () => {
    expect(span(leechPose('cast', ph(0.4, 0.1)).xs)).toBeLessThan(span(leechPose('cast', ph(0.4, 1)).xs));
  });

  it('idle slithers: the spine moves with the clock', () => {
    expect(leechPose('idle', ph(0.4)).ys).not.toEqual(leechPose('idle', ph(0.9)).ys);
  });

  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of ['cast', 'idle', 'latch', 'death'] as LeechState[]) {
      expect(leechPose(s, ph(0.4), true)).toEqual(leechPose(s, ph(7.7), true));
      expect(leechPose(s, ph(0.4), true).ys).toEqual(leechPose(s, ph(LEECH_STATIC_T), false).ys);
    }
  });

  it('latch is bunched up, fat and drips; idle is not', () => {
    const latch = leechPose('latch', ph(0.4));
    const idle = leechPose('idle', ph(0.4));
    expect(span(latch.xs)).toBeLessThan(span(idle.xs));
    expect(latch.girth).toBeGreaterThan(idle.girth);
    expect(latch.drip).toBeGreaterThan(0);
    expect(idle.drip).toBe(0);
  });

  it('death fades out and only death fades', () => {
    expect(leechPose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(leechPose('death', ph(0.4), false, 0).alpha).toBe(0);
    expect(leechPose('idle', ph(0.4), false, 0).alpha).toBe(1);
  });
});

describe('paintBrineLeech', () => {
  it('draws into both layers and is deterministic', () => {
    const run = (): number => {
      const u = recordGfx();
      const g = recordGfx();
      paintBrineLeech(u.gfx, g.gfx, 100, 100, ph(0.4), 1, 0x3aa0ff, 'latch');
      return u.calls.length * 1000 + g.calls.length;
    };
    expect(run()).toBe(run());
    expect(run()).toBeGreaterThan(1000);
  });
});
