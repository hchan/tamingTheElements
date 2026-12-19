import { describe, expect, it } from 'vitest';
import { LAVA_CRACK_ENABLED, LAVA_OWNER, TRAP_BOX_PX, TrapKind } from '@core/index';
import { VENT_STATIC_T, paintMagmaVent, paintMagmaVentTrap, ventPose, ventStateOf, type VentState } from './magma-vent-paint';
import { paintTrap } from './trap-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const FIRE = 0xff7a1a;

describe('ventPose', () => {
  it('cast is a hairline that lengthens with arm, with no column', () => {
    expect(ventPose('cast', ph(0.4, 0.1)).crack).toBeLessThan(ventPose('cast', ph(0.4, 1)).crack);
    expect(ventPose('cast', ph(0.4, 0.5)).column).toBe(0);
    expect(ventPose('cast', ph(0.4, 0.5)).glow).toBeLessThan(ventPose('idle', ph(0.4)).glow);
  });
  it('idle glows and pulses with the clock', () => {
    expect(ventPose('idle', ph(0.4)).glow).toBeGreaterThan(0.3);
    expect(ventPose('idle', ph(0.4)).glow).not.toBe(ventPose('idle', ph(0.9)).glow);
  });
  it('only trigger has a lava column, and only pool and death have a full pool', () => {
    expect(ventPose('trigger', ph(0.4)).column).toBe(1);
    for (const s of ['cast', 'idle', 'pool', 'death'] as VentState[]) expect(ventPose(s, ph(0.4)).column).toBe(0);
    expect(ventPose('pool', ph(0.4)).pool).toBe(1);
    expect(ventPose('idle', ph(0.4)).pool).toBe(0);
  });
  it('death fades out and only death fades', () => {
    expect(ventPose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(ventPose('death', ph(0.4), false, 0).alpha).toBe(0);
    expect(ventPose('pool', ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of ['cast', 'idle', 'trigger', 'pool', 'death'] as VentState[]) {
      expect(ventPose(s, ph(0.4), true)).toEqual(ventPose(s, ph(7.7), true));
      expect(ventPose(s, ph(0.4), true)).toEqual(ventPose(s, ph(VENT_STATIC_T), false));
    }
  });
});

describe('ventStateOf', () => {
  it('maps phase and pool stage to the pose', () => {
    expect(ventStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(ventStateOf(ph(0.4)).state).toBe('idle');
    expect(ventStateOf(ph(0.4), true).state).toBe('pool');
    expect(ventStateOf(ph(0.4, 1, 0.75), true)).toEqual({ state: 'death', fade: 0.25 });
    expect(ventStateOf(ph(0.4), false, true).state).toBe('trigger');
  });
});

describe('Fire Bomb path switch (LAVA_CRACK_ENABLED)', () => {
  const armed = ph(0.4);
  const draw = (kind: number, lava?: boolean, phase: TrapPhase = armed, owner = LAVA_OWNER, pool = false): string => {
    const u = recordGfx();
    const g = recordGfx();
    if (lava === undefined) paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, FIRE);
    else paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, FIRE, undefined, owner, pool, lava);
    return JSON.stringify([u.calls, g.calls]);
  };
  it('is on in the shipped data, so a Lavax Fire Bomb is the vent and any other owner keeps the Fire Bomb look', () => {
    expect(LAVA_CRACK_ENABLED).toBe(true);
    const u = recordGfx();
    const g = recordGfx();
    paintTrap(u.gfx, g.gfx, TrapKind.fireBomb, 100, 200, armed, 1, FIRE, undefined, LAVA_OWNER); // default flags
    expect(JSON.stringify([u.calls, g.calls])).toBe(draw(TrapKind.fireBomb, true));
    expect(draw(TrapKind.fireBomb)).toBe(draw(TrapKind.fireBomb, false));
  });
  it('flag on: a Lavax Fire Bomb is the vent, drawn at the box centre', () => {
    expect(draw(TrapKind.fireBomb, true)).not.toBe(draw(TrapKind.fireBomb, false));
    const u = recordGfx();
    const g = recordGfx();
    paintMagmaVentTrap(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, armed, 1, FIRE);
    expect(draw(TrapKind.fireBomb, true)).toBe(JSON.stringify([u.calls, g.calls]));
  });
  it('flag on: the right pose per phase', () => {
    const at = (state: VentState, phase: TrapPhase, fade = 1): string => {
      const u = recordGfx();
      const g = recordGfx();
      paintMagmaVent(u.gfx, g.gfx, 100 + TRAP_BOX_PX / 2, 200 + TRAP_BOX_PX / 2, phase, 1, FIRE, state, phase.t === VENT_STATIC_T, fade);
      return JSON.stringify([u.calls, g.calls]);
    };
    const cast = ph(0.4, 0.5);
    expect(draw(TrapKind.fireBomb, true, cast)).toBe(at('cast', cast));
    expect(draw(TrapKind.fireBomb, true, armed)).toBe(at('idle', armed));
    expect(draw(TrapKind.fireBomb, true, armed, LAVA_OWNER, true)).toBe(at('pool', armed));
    const dying = ph(0.4, 1, 0.5);
    expect(draw(TrapKind.fireBomb, true, dying, LAVA_OWNER, true)).toBe(at('death', dying, 0.5));
    expect(at('trigger', armed)).not.toBe(at('idle', armed));
  });
  it('flag on and reduced motion (frozen clock): the clock no longer moves the picture', () => {
    expect(draw(TrapKind.fireBomb, true, ph(VENT_STATIC_T))).toBe(draw(TrapKind.fireBomb, true, ph(VENT_STATIC_T)));
    expect(draw(TrapKind.fireBomb, true, ph(0.4))).not.toBe(draw(TrapKind.fireBomb, true, ph(VENT_STATIC_T)));
  });
  it('flag on: a Fire Bomb owned by anyone but Lavax stays a Fire Bomb', () => {
    expect(draw(TrapKind.fireBomb, true, armed, 'rokcore')).toBe(draw(TrapKind.fireBomb, false));
    expect(draw(TrapKind.fireBomb, true, armed, '')).toBe(draw(TrapKind.fireBomb, false));
    expect(draw(TrapKind.fireBomb, true, armed, 'rokcore', true)).toBe(draw(TrapKind.fireBomb, false));
  });
  it('other kinds ignore the flag', () => {
    for (const k of [TrapKind.puddle, TrapKind.spike, TrapKind.gust, TrapKind.moth]) expect(draw(k, true)).toBe(draw(k, false));
  });
});
