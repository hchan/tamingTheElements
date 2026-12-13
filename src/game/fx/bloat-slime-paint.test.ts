import { describe, expect, it } from 'vitest';
import { SLIME_STATIC_T, paintBloatSlime, slimeBurstLatched, paintBloatSlimeTrap, slimePose, slimeStateOf, type SlimeState } from './bloat-slime-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const WATER = 0x3a8fd0;
const STATES: SlimeState[] = ['cast', 'idle', 'trigger', 'death'];

const draw = (state: SlimeState, phase: TrapPhase, fade = 1, reduced = false): string => {
  const u = recordGfx();
  const g = recordGfx();
  paintBloatSlime(u.gfx, g.gfx, 50, 60, phase, 1, WATER, state, reduced, fade);
  return JSON.stringify([u.calls, g.calls]);
};

describe('slimePose', () => {
  it('cast swells with arm, with no globs', () => {
    expect(slimePose('cast', ph(0.4, 0.1)).sac).toBeLessThan(slimePose('cast', ph(0.4, 1)).sac);
    expect(slimePose('cast', ph(0.4, 0.5)).globs).toBe(0);
  });
  it('idle is a full sac that wobbles with the clock', () => {
    expect(slimePose('idle', ph(0.4)).sac).toBe(1);
    expect(slimePose('idle', ph(0.4)).wobble).not.toBe(slimePose('idle', ph(0.9)).wobble);
  });
  it('only trigger throws globs, and the sac is gone after the burst', () => {
    expect(slimePose('trigger', ph(0.4)).globs).toBe(1);
    for (const s of ['cast', 'idle', 'death'] as SlimeState[]) expect(slimePose(s, ph(0.4)).globs).toBe(0);
    expect(slimePose('trigger', ph(0.4)).sac).toBe(0);
    expect(slimePose('death', ph(0.4)).smear).toBe(1);
  });
  it('death fades out and only death fades', () => {
    expect(slimePose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(slimePose('death', ph(0.4), false, 0).alpha).toBe(0);
    expect(slimePose('idle', ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of STATES) {
      expect(slimePose(s, ph(0.4), true)).toEqual(slimePose(s, ph(7.7), true));
      expect(slimePose(s, ph(0.4), true)).toEqual(slimePose(s, ph(SLIME_STATIC_T), false));
    }
  });
});

describe('slimeStateOf', () => {
  it('maps phase to the pose', () => {
    expect(slimeStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(slimeStateOf(ph(0.4)).state).toBe('idle');
    expect(slimeStateOf(ph(0.4, 1, 0.75))).toEqual({ state: 'death', fade: 0.25 });
    expect(slimeStateOf(ph(0.4), true).state).toBe('trigger');
  });
});

describe('paintBloatSlime', () => {
  it('draws something distinct in every state', () => {
    const shots = STATES.map((s) => draw(s, ph(0.4, s === 'cast' ? 0.5 : 1)));
    expect(new Set(shots).size).toBe(STATES.length);
  });
  it('a fully faded death draws nothing visible', () => {
    const u = recordGfx();
    paintBloatSlime(u.gfx, recordGfx().gfx, 0, 0, ph(0.4), 1, WATER, 'death', false, 0);
    const fills = u.calls.filter((c) => c.fn === 'fillStyle');
    expect(fills.length).toBeGreaterThan(0);
    expect(fills.every((c) => c.args[1] === 0)).toBe(true);
  });
  it('reduced motion: the clock no longer moves the picture', () => {
    expect(draw('idle', ph(0.4), 1, true)).toBe(draw('idle', ph(7.7), 1, true));
    expect(draw('idle', ph(0.4))).not.toBe(draw('idle', ph(0.9)));
  });
  it('the trap-shaped wrapper picks the pose from the phase', () => {
    const u = recordGfx();
    const g = recordGfx();
    paintBloatSlimeTrap(u.gfx, g.gfx, 50, 60, ph(0.4, 0.5), 1, WATER);
    expect(JSON.stringify([u.calls, g.calls])).toBe(draw('cast', ph(0.4, 0.5)));
  });
});

describe('slimeBurstLatched', () => {
  it('latches on a life drop into the sticky span and holds while it counts down', () => {
    expect(slimeBurstLatched(200, false, 60, 0)).toBe(true);
    expect(slimeBurstLatched(60, true, 59, 0)).toBe(true);
    expect(slimeBurstLatched(55, true, 55, 0)).toBe(true);
    expect(slimeBurstLatched(60, false, 59, 0)).toBe(false);
    expect(slimeBurstLatched(-1, false, 50, 0)).toBe(false);
    expect(slimeBurstLatched(200, false, 60, 5)).toBe(false);
    expect(slimeBurstLatched(1, true, 0, 0)).toBe(false);
  });
  it('a burst paints a smear and globs under the victim, and still draws when armed with latched true', () => {
    const u = recordGfx();
    const g = recordGfx();
    paintBloatSlimeTrap(u.gfx, g.gfx, 50, 60, ph(0.4), 1, WATER, true);
    expect(u.calls.length).toBeGreaterThan(8);
  });
});

describe('burst frames hold for the whole sticky floor', () => {
  it('draws the smear and three globs from the first floor tick to the last, static under reduced motion', () => {
    const calls = (life: number, reduced: boolean): string => {
      const u = recordGfx();
      const g = recordGfx();
      const phase = reduced ? ph(SLIME_STATIC_T) : ph(0.4, 1, 0);
      paintBloatSlimeTrap(u.gfx, g.gfx, 50, 60, phase, 1, WATER, slimeBurstLatched(200, false, life, 0));
      return JSON.stringify([u.calls, g.calls]);
    };
    for (const life of [60, 30, 1]) {
      expect(calls(life, false)).toBe(calls(60, false));
      expect(calls(life, false).length).toBeGreaterThan(400);
    }
    expect(calls(60, true)).toBe(calls(30, true));
  });
});
