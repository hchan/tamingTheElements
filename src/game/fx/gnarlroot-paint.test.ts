import { describe, expect, it } from 'vitest';
import { GNARL_STATIC_T, gnarlPose, gnarlStateOf, paintGnarlroot, paintGnarlrootTrap, type GnarlState } from './gnarlroot-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const EARTH = 0x7a5a2a;
const STATES: GnarlState[] = ['cast', 'idle', 'trigger', 'death'];

const draw = (state: GnarlState, phase: TrapPhase, fade = 1, reduced = false): { u: number; g: number; json: string } => {
  const u = recordGfx();
  const g = recordGfx();
  paintGnarlroot(u.gfx, g.gfx, 100, 200, phase, 1, EARTH, state, reduced, fade);
  return { u: u.calls.length, g: g.calls.length, json: JSON.stringify([u.calls, g.calls]) };
};

describe('gnarlPose', () => {
  it('cast rises with arm, with no lash', () => {
    expect(gnarlPose('cast', ph(0.4, 0.1)).rise).toBeLessThan(gnarlPose('cast', ph(0.4, 1)).rise);
    expect(gnarlPose('cast', ph(0.4, 0.5)).lash).toBe(0);
  });
  it('idle sways with the clock; only trigger lashes', () => {
    expect(gnarlPose('idle', ph(0.4)).sway).not.toBe(gnarlPose('idle', ph(0.9)).sway);
    expect(gnarlPose('trigger', ph(0.4)).lash).toBe(1);
    for (const s of ['cast', 'idle', 'death'] as GnarlState[]) expect(gnarlPose(s, ph(0.4)).lash).toBe(0);
  });
  it('death fades out and withers; only death fades', () => {
    expect(gnarlPose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(gnarlPose('death', ph(0.4), false, 0).alpha).toBe(0);
    expect(gnarlPose('death', ph(0.4), false, 0).wither).toBe(1);
    expect(gnarlPose('idle', ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of STATES) {
      expect(gnarlPose(s, ph(0.4, 1, 0.9), true)).toEqual(gnarlPose(s, ph(7.7), true));
      expect(gnarlPose(s, ph(0.4), true)).toEqual(gnarlPose(s, ph(GNARL_STATIC_T), false));
    }
  });
});

describe('paintGnarlroot', () => {
  it('every pose draws something', () => {
    for (const s of STATES) {
      const d = draw(s, ph(0.4, s === 'cast' ? 0.5 : 1));
      expect(d.u + d.g, s).toBeGreaterThan(0);
    }
  });
  it('trigger draws the whip on the glow layer; the others do not', () => {
    expect(draw('trigger', ph(0.4)).g).toBeGreaterThan(0);
    for (const s of ['cast', 'idle', 'death'] as GnarlState[]) expect(draw(s, ph(0.4)).g).toBe(0);
  });
  it('death fades: the picture changes and its alphas shrink with fade', () => {
    const maxAlpha = (fade: number): number => {
      const u = recordGfx<number>();
      paintGnarlroot(u.gfx, recordGfx().gfx, 100, 200, ph(0.4), 1, EARTH, 'death', false, fade);
      return Math.max(...u.calls.filter((c) => c.fn === 'fillStyle' || c.fn === 'lineStyle').map((c) => c.args[c.args.length - 1] ?? 0));
    };
    expect(maxAlpha(0.2)).toBeLessThan(maxAlpha(1));
    expect(draw('death', ph(0.4), 0.2).json).not.toBe(draw('death', ph(0.4), 1).json);
  });
  it('reduced motion is static: the clock no longer changes the picture', () => {
    for (const s of STATES) {
      expect(draw(s, ph(0.4), 1, true).json, s).toBe(draw(s, ph(7.7), 1, true).json);
    }
    expect(draw('trigger', ph(0.4)).json).not.toBe(draw('trigger', ph(0.9)).json);
  });
  it('the poses differ from each other', () => {
    const set = new Set(STATES.map((s) => draw(s, ph(0.4, s === 'cast' ? 0.5 : 1), 0.5).json));
    expect(set.size).toBe(STATES.length);
  });
});

describe('gnarlStateOf and the trap wrapper', () => {
  it('maps phase to the pose', () => {
    expect(gnarlStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(gnarlStateOf(ph(0.4)).state).toBe('idle');
    expect(gnarlStateOf(ph(0.4, 1, 0.75))).toEqual({ state: 'death', fade: 0.25 });
    expect(gnarlStateOf(ph(0.4), true).state).toBe('trigger');
  });
  it('paintGnarlrootTrap matches the matching pose', () => {
    const u = recordGfx();
    const g = recordGfx();
    paintGnarlrootTrap(u.gfx, g.gfx, 100, 200, ph(0.4), 1, EARTH);
    expect(JSON.stringify([u.calls, g.calls])).toBe(draw('idle', ph(0.4)).json);
  });
});
