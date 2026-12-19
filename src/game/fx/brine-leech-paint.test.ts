import { describe, expect, it } from 'vitest';
import { BRINE_LEECH_ENABLED, LEECH_OWNER, TRAP_BOX_PX, TrapKind } from '@core/index';
import { LEECH_JOINTS, LEECH_STATIC_T, leechPose, leechStateOf, paintBrineLeech, paintBrineLeechTrap, type LeechState } from './brine-leech-paint';
import { paintTrap } from './trap-paint';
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
    expect(latch.drip).toBeCloseTo(0.5767, 4);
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

describe('Puddle path switch (BRINE_LEECH_ENABLED)', () => {
  const armed = ph(0.4);
  const draw = (kind: number, leech?: boolean, phase: TrapPhase = armed, owner = LEECH_OWNER, latched = false): string => {
    const u = recordGfx();
    const g = recordGfx();
    if (leech === undefined) paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, 0x3aa0ff);
    else paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, 0x3aa0ff, leech, owner, latched);
    return JSON.stringify([u.calls, g.calls]);
  };
  it('is on in the shipped data, so the default Curomo Puddle is the leech', () => {
    expect(BRINE_LEECH_ENABLED).toBe(true);
    const u = recordGfx();
    const g = recordGfx();
    paintTrap(u.gfx, g.gfx, TrapKind.puddle, 100, 200, armed, 1, 0x3aa0ff, undefined, LEECH_OWNER);
    expect(JSON.stringify([u.calls, g.calls])).toBe(draw(TrapKind.puddle, true));
    expect(draw(TrapKind.puddle)).toBe(draw(TrapKind.puddle, false)); // no owner: any other hero's Puddle is unchanged
  });
  it('flag on draws the leech for the Puddle kind, flag off the Puddle', () => {
    expect(draw(TrapKind.puddle, true)).not.toBe(draw(TrapKind.puddle, false));
    const u = recordGfx();
    const g = recordGfx();
    paintBrineLeechTrap(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, armed, 1, 0x3aa0ff);
    expect(draw(TrapKind.puddle, true)).toBe(JSON.stringify([u.calls, g.calls]));
  });
  it('flag on: a Puddle owned by anyone but Curomo stays a Puddle', () => {
    expect(draw(TrapKind.puddle, true, armed, 'fiara')).toBe(draw(TrapKind.puddle, false));
    expect(draw(TrapKind.puddle, true, armed, '')).toBe(draw(TrapKind.puddle, false));
    expect(draw(TrapKind.puddle, true, armed, 'fiara', true)).toBe(draw(TrapKind.puddle, false));
  });
  it('a latched Curomo leech draws the latch pose, not the idle slither', () => {
    expect(leechStateOf(ph(0.4), true).state).toBe('latch');
    expect(leechStateOf(ph(0.4, 0.5), true).state).toBe('cast');
    const u = recordGfx();
    const g = recordGfx();
    paintBrineLeech(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, armed, 1, 0x3aa0ff, 'latch');
    expect(draw(TrapKind.puddle, true, armed, LEECH_OWNER, true)).toBe(JSON.stringify([u.calls, g.calls]));
    expect(draw(TrapKind.puddle, true, armed, LEECH_OWNER, true)).not.toBe(draw(TrapKind.puddle, true));
  });
  it('other kinds ignore the flag', () => {
    for (const k of [TrapKind.fireBomb, TrapKind.spike, TrapKind.gust, TrapKind.moth]) expect(draw(k, true)).toBe(draw(k, false));
  });
  it('maps arm and urgency to cast, idle and death', () => {
    expect(leechStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(leechStateOf(ph(0.4)).state).toBe('idle');
    expect(leechStateOf({ arm: 1, t: 0.4, urgency: 0.75 })).toEqual({ state: 'death', fade: 0.25 });
  });
});
