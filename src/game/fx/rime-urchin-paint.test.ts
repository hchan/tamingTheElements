import { describe, expect, it } from 'vitest';
import { MAW_OWNER, RIME_URCHIN_ENABLED, TRAP_BOX_PX, TrapKind, URCHIN_OWNER } from '@core/index';
import { URCHIN_STATIC_T, paintRimeUrchin, paintRimeUrchinTrap, urchinPose, urchinStateOf, type UrchinState } from './rime-urchin-paint';
import { paintTrap } from './trap-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const ICE = 0x6ab8d8;
const STATES: UrchinState[] = ['cast', 'idle', 'trigger', 'death'];

describe('urchinPose', () => {
  it('cast rises and grows its spines with arm, and glints less than idle', () => {
    expect(urchinPose('cast', ph(0.4, 0.1)).mound).toBeLessThan(urchinPose('cast', ph(0.4, 1)).mound);
    expect(urchinPose('cast', ph(0.4, 0.1)).spines).toBeLessThan(urchinPose('cast', ph(0.4, 1)).spines);
    expect(urchinPose('cast', ph(0.4, 0.5)).frost).toBeLessThan(urchinPose('idle', ph(0.4)).frost);
  });
  it('idle has spines out, a frost glint that pulses with the clock and no melt', () => {
    const p = urchinPose('idle', ph(0.4));
    expect(p.spines).toBeGreaterThan(0.6);
    expect(p.melt).toBe(0);
    expect(p.frost).not.toBe(urchinPose('idle', ph(0.9)).frost);
  });
  it('only trigger bursts: spines at full length and a flash', () => {
    expect(urchinPose('trigger', ph(0.4)).spines).toBe(1);
    expect(urchinPose('trigger', ph(0.4)).flash).toBe(1);
    expect(urchinPose('trigger', ph(0.4)).spines).toBeGreaterThan(urchinPose('idle', ph(0.4)).spines);
    for (const s of ['cast', 'idle', 'death'] as UrchinState[]) expect(urchinPose(s, ph(0.4)).flash).toBe(0);
  });
  it('death melts: spines sink, melt grows and alpha fades; only death melts', () => {
    expect(urchinPose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(urchinPose('death', ph(0.4), false, 0).alpha).toBe(0);
    expect(urchinPose('death', ph(0.4), false, 0.25).melt).toBeGreaterThan(urchinPose('death', ph(0.4), false, 0.9).melt);
    expect(urchinPose('death', ph(0.4), false, 0.25).spines).toBeLessThan(urchinPose('death', ph(0.4), false, 0.9).spines);
    for (const s of ['cast', 'idle', 'trigger'] as UrchinState[]) expect(urchinPose(s, ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of STATES) {
      expect(urchinPose(s, ph(0.4), true)).toEqual(urchinPose(s, ph(7.7), true));
      expect(urchinPose(s, ph(0.4), true)).toEqual(urchinPose(s, ph(URCHIN_STATIC_T), false));
    }
  });
});

describe('urchinStateOf', () => {
  it('maps phase and burst to the pose', () => {
    expect(urchinStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(urchinStateOf(ph(0.4)).state).toBe('idle');
    expect(urchinStateOf(ph(0.4, 1, 0.75))).toEqual({ state: 'death', fade: 0.25 });
    expect(urchinStateOf(ph(0.4), true).state).toBe('trigger');
  });
});

describe('Spike path switch (RIME_URCHIN_ENABLED)', () => {
  const armed = ph(0.4);
  const draw = (kind: number, urchin?: boolean, phase: TrapPhase = armed, owner: string = URCHIN_OWNER, burst = false): string => {
    const u = recordGfx();
    const g = recordGfx();
    if (urchin === undefined) paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, ICE);
    else paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, ICE, undefined, owner, burst, undefined, undefined, urchin);
    return JSON.stringify([u.calls, g.calls]);
  };
  it('is off in the shipped data, so the default Spike look is unchanged', () => {
    expect(RIME_URCHIN_ENABLED).toBe(false);
    expect(draw(TrapKind.spike)).toBe(draw(TrapKind.spike, false));
    expect(draw(TrapKind.spike, undefined, armed, URCHIN_OWNER)).toBe(draw(TrapKind.spike, false));
  });
  it('flag on: a Morblass Spike is the urchin, drawn at the box centre', () => {
    expect(draw(TrapKind.spike, true)).not.toBe(draw(TrapKind.spike, false));
    const u = recordGfx();
    const g = recordGfx();
    paintRimeUrchinTrap(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, armed, 1, ICE);
    expect(draw(TrapKind.spike, true)).toBe(JSON.stringify([u.calls, g.calls]));
  });
  it('flag on: the right pose per phase', () => {
    const at = (state: UrchinState, phase: TrapPhase, fade = 1): string => {
      const u = recordGfx();
      const g = recordGfx();
      paintRimeUrchin(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, phase, 1, ICE, state, phase.t === URCHIN_STATIC_T, fade);
      return JSON.stringify([u.calls, g.calls]);
    };
    const cast = ph(0.4, 0.5);
    expect(draw(TrapKind.spike, true, cast)).toBe(at('cast', cast));
    expect(draw(TrapKind.spike, true, armed)).toBe(at('idle', armed));
    expect(draw(TrapKind.spike, true, armed, URCHIN_OWNER, true)).toBe(at('trigger', armed));
    const dying = ph(0.4, 1, 0.5);
    expect(draw(TrapKind.spike, true, dying)).toBe(at('death', dying, 0.5));
    expect(at('trigger', armed)).not.toBe(at('idle', armed));
    expect(at('cast', cast)).not.toBe(at('idle', armed));
    expect(at('death', dying, 0.5)).not.toBe(at('idle', armed));
  });
  it('flag on and reduced motion (frozen clock): the static pose differs from a live clock', () => {
    expect(draw(TrapKind.spike, true, ph(0.4))).not.toBe(draw(TrapKind.spike, true, ph(URCHIN_STATIC_T)));
  });
  it('flag on: a Spike owned by anyone but Morblass stays a Spike, including the Ash Maw owner', () => {
    expect(draw(TrapKind.spike, true, armed, 'fiara')).toBe(draw(TrapKind.spike, false));
    expect(draw(TrapKind.spike, true, armed, '')).toBe(draw(TrapKind.spike, false));
    expect(draw(TrapKind.spike, true, armed, 'fiara', true)).toBe(draw(TrapKind.spike, false));
    expect(draw(TrapKind.spike, true, armed, MAW_OWNER)).toBe(draw(TrapKind.spike, false));
    expect(draw(TrapKind.spike, true, armed, MAW_OWNER, true)).toBe(draw(TrapKind.spike, false));
  });
  it('flag off: the urchin owner keeps the Spike look in every phase', () => {
    for (const p of [ph(0.4, 0.5), armed, ph(0.4, 1, 0.5)]) expect(draw(TrapKind.spike, false, p)).toBe(draw(TrapKind.spike, false, p, ''));
  });
  it('other kinds ignore the flag, even for the urchin owner', () => {
    for (const k of [TrapKind.fireBomb, TrapKind.puddle, TrapKind.gust, TrapKind.moth]) expect(draw(k, true)).toBe(draw(k, false));
  });
});
