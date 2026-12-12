import { describe, expect, it } from 'vitest';
import { ASH_MAW_ENABLED, MAW_OWNER, TRAP_BOX_PX, TrapKind } from '@core/index';
import { MAW_STATIC_T, mawPose, mawStateOf, paintAshMaw, paintAshMawTrap, type MawState } from './ash-maw-paint';
import { paintTrap } from './trap-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const FIRE = 0xff7a1a;
const STATES: MawState[] = ['cast', 'idle', 'trigger', 'death'];

describe('mawPose', () => {
  it('cast heaves up and opens with arm, and glows less than idle', () => {
    expect(mawPose('cast', ph(0.4, 0.1)).mound).toBeLessThan(mawPose('cast', ph(0.4, 1)).mound);
    expect(mawPose('cast', ph(0.4, 0.1)).gap).toBeLessThan(mawPose('cast', ph(0.4, 1)).gap);
    expect(mawPose('cast', ph(0.4, 0.5)).glow).toBeLessThan(mawPose('idle', ph(0.4)).glow);
  });
  it('idle has jaws ajar, a smouldering glow and wisps that pulse with the clock', () => {
    const p = mawPose('idle', ph(0.4));
    expect(p.gap).toBeGreaterThan(0.3);
    expect(p.wisps).toBeGreaterThan(0.5);
    expect(p.glow).not.toBe(mawPose('idle', ph(0.9)).glow);
  });
  it('only trigger has the bite: jaws shut and a flash', () => {
    expect(mawPose('trigger', ph(0.4)).gap).toBe(0);
    expect(mawPose('trigger', ph(0.4)).flash).toBe(1);
    for (const s of ['cast', 'idle', 'death'] as MawState[]) expect(mawPose(s, ph(0.4)).flash).toBe(0);
  });
  it('death fades out and only death fades', () => {
    expect(mawPose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(mawPose('death', ph(0.4), false, 0).alpha).toBe(0);
    expect(mawPose('idle', ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of STATES) {
      expect(mawPose(s, ph(0.4), true)).toEqual(mawPose(s, ph(7.7), true));
      expect(mawPose(s, ph(0.4), true)).toEqual(mawPose(s, ph(MAW_STATIC_T), false));
    }
  });
});

describe('mawStateOf', () => {
  it('maps phase and bite to the pose', () => {
    expect(mawStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(mawStateOf(ph(0.4)).state).toBe('idle');
    expect(mawStateOf(ph(0.4, 1, 0.75))).toEqual({ state: 'death', fade: 0.25 });
    expect(mawStateOf(ph(0.4), true).state).toBe('trigger');
  });
});

describe('Spike path switch (ASH_MAW_ENABLED)', () => {
  const armed = ph(0.4);
  const draw = (kind: number, maw?: boolean, phase: TrapPhase = armed, owner = MAW_OWNER, bite = false): string => {
    const u = recordGfx();
    const g = recordGfx();
    if (maw === undefined) paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, FIRE);
    else paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, FIRE, undefined, owner, bite, undefined, maw);
    return JSON.stringify([u.calls, g.calls]);
  };
  it('is live in the shipped data, and an ownerless default Spike look is unchanged', () => {
    expect(ASH_MAW_ENABLED).toBe(true);
    expect(draw(TrapKind.spike)).toBe(draw(TrapKind.spike, false)); // no owner given: a plain Spike
  });
  it('flag on: a Sindarosa Spike is the maw, drawn at the box centre', () => {
    expect(draw(TrapKind.spike, true)).not.toBe(draw(TrapKind.spike, false));
    const u = recordGfx();
    const g = recordGfx();
    paintAshMawTrap(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, armed, 1, FIRE);
    expect(draw(TrapKind.spike, true)).toBe(JSON.stringify([u.calls, g.calls]));
  });
  it('flag on: the right pose per phase', () => {
    const at = (state: MawState, phase: TrapPhase, fade = 1): string => {
      const u = recordGfx();
      const g = recordGfx();
      paintAshMaw(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, phase, 1, FIRE, state, phase.t === MAW_STATIC_T, fade);
      return JSON.stringify([u.calls, g.calls]);
    };
    const cast = ph(0.4, 0.5);
    expect(draw(TrapKind.spike, true, cast)).toBe(at('cast', cast));
    expect(draw(TrapKind.spike, true, armed)).toBe(at('idle', armed));
    expect(draw(TrapKind.spike, true, armed, MAW_OWNER, true)).toBe(at('trigger', armed));
    const dying = ph(0.4, 1, 0.5);
    expect(draw(TrapKind.spike, true, dying)).toBe(at('death', dying, 0.5));
    expect(at('trigger', armed)).not.toBe(at('idle', armed));
    expect(at('cast', cast)).not.toBe(at('idle', armed));
  });
  it('flag on and reduced motion (frozen clock): the clock no longer moves the picture', () => {
    expect(draw(TrapKind.spike, true, ph(MAW_STATIC_T))).toBe(draw(TrapKind.spike, true, ph(MAW_STATIC_T)));
    expect(draw(TrapKind.spike, true, ph(0.4))).not.toBe(draw(TrapKind.spike, true, ph(MAW_STATIC_T)));
  });
  it('flag on: a Spike owned by anyone but Sindarosa stays a Spike', () => {
    expect(draw(TrapKind.spike, true, armed, 'fiara')).toBe(draw(TrapKind.spike, false));
    expect(draw(TrapKind.spike, true, armed, '')).toBe(draw(TrapKind.spike, false));
    expect(draw(TrapKind.spike, true, armed, 'fiara', true)).toBe(draw(TrapKind.spike, false));
  });
  it('other kinds ignore the flag', () => {
    for (const k of [TrapKind.fireBomb, TrapKind.puddle, TrapKind.gust, TrapKind.moth]) expect(draw(k, true)).toBe(draw(k, false));
  });
});
