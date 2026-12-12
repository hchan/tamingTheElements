import { describe, expect, it } from 'vitest';
import { HUSK_STATIC_T, huskPose, huskStateOf, paintStoneHusk, paintStoneHuskTrap, type HuskState } from './stone-husk-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const EARTH = 0x8a6a3a;
const STATES: HuskState[] = ['cast', 'idle', 'trigger', 'death'];

const draw = (state: HuskState, phase: TrapPhase, fade = 1, reduced = false): string => {
  const u = recordGfx();
  const g = recordGfx();
  paintStoneHusk(u.gfx, g.gfx, 100, 200, phase, 1, EARTH, state, reduced, fade);
  return JSON.stringify([u.calls, g.calls]);
};

describe('huskPose', () => {
  it('cast grows with arm', () => {
    expect(huskPose('cast', ph(0.4, 0.1)).size).toBeLessThan(huskPose('cast', ph(0.4, 1)).size);
    expect(huskPose('cast', ph(0.4, 0.5)).flinch).toBe(0);
  });
  it('idle sways with the clock', () => {
    expect(huskPose('idle', ph(0.4)).sway).not.toBe(huskPose('idle', ph(0.9)).sway);
  });
  it('only trigger flinches and only death cracks', () => {
    expect(huskPose('trigger', ph(0.4)).flinch).toBe(1);
    for (const s of ['cast', 'idle', 'death'] as HuskState[]) expect(huskPose(s, ph(0.4)).flinch).toBe(0);
    expect(huskPose('death', ph(0.4), false, 0.25).crack).toBe(0.75);
    expect(huskPose('idle', ph(0.4)).crack).toBe(0);
  });
  it('death fades out and only death fades', () => {
    expect(huskPose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(huskPose('death', ph(0.4), false, 0).alpha).toBe(0);
    expect(huskPose('idle', ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of STATES) {
      expect(huskPose(s, ph(0.4), true)).toEqual(huskPose(s, ph(7.7), true));
      expect(huskPose(s, ph(0.4), true)).toEqual(huskPose(s, ph(HUSK_STATIC_T), false));
    }
  });
});

describe('huskStateOf', () => {
  it('maps phase and hit to the pose', () => {
    expect(huskStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(huskStateOf(ph(0.4)).state).toBe('idle');
    expect(huskStateOf(ph(0.4), true).state).toBe('trigger');
    expect(huskStateOf(ph(0.4, 1, 0.75))).toEqual({ state: 'death', fade: 0.25 });
  });
});

describe('paintStoneHusk', () => {
  it('draws something in every pose and the poses differ', () => {
    const out = STATES.map((s) => draw(s, ph(0.4, s === 'cast' ? 0.5 : 1), 0.5));
    for (const o of out) expect(o).not.toBe('[[],[]]');
    expect(new Set(out).size).toBe(STATES.length);
  });
  it('a clock tick moves idle, but the frozen clock does not', () => {
    expect(draw('idle', ph(0.4))).not.toBe(draw('idle', ph(0.9)));
    expect(draw('idle', ph(0.4), 1, true)).toBe(draw('idle', ph(7.7), 1, true));
  });
  it('the trap-shaped wrapper on the frozen clock equals the static idle pose', () => {
    const u = recordGfx();
    const g = recordGfx();
    paintStoneHuskTrap(u.gfx, g.gfx, 100, 200, ph(HUSK_STATIC_T), 1, EARTH);
    expect(JSON.stringify([u.calls, g.calls])).toBe(draw('idle', ph(HUSK_STATIC_T), 1, true));
  });
});
