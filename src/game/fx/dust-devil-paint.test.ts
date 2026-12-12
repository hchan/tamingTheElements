import { describe, expect, it } from 'vitest';
import { ASH_MAW_ENABLED, BRINE_LEECH_ENABLED, CHIME_OWNER, DEVIL_OWNER, DUST_DEVIL_ENABLED, LEECH_OWNER, MAW_OWNER, TRAP_BOX_PX, TrapKind, URCHIN_OWNER } from '@core/index';
import { DEVIL_STATIC_T, devilPose, devilStateOf, paintDustDevil, paintDustDevilTrap, type DevilState } from './dust-devil-paint';
import { paintTrap } from './trap-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const AIR = 0xb8d8c8;
const STATES: DevilState[] = ['cast', 'idle', 'trigger', 'death'];

describe('devilPose', () => {
  it('cast grows with arm', () => {
    expect(devilPose('cast', ph(0.4, 0.1)).size).toBeLessThan(devilPose('cast', ph(0.4, 1)).size);
  });
  it('idle is a low skirt; trigger rises and flings grit', () => {
    expect(devilPose('idle', ph(0.4)).fling).toBe(0);
    expect(devilPose('trigger', ph(0.4)).height).toBeGreaterThan(devilPose('idle', ph(0.4)).height);
    expect(devilPose('trigger', ph(0.4)).fling).toBeGreaterThan(0);
  });
  it('death fades; only death fades', () => {
    expect(devilPose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    for (const s of ['cast', 'idle', 'trigger'] as DevilState[]) expect(devilPose(s, ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of STATES) {
      expect(devilPose(s, ph(0.4), true)).toEqual(devilPose(s, ph(7.7), true));
      expect(devilPose(s, ph(0.4), true)).toEqual(devilPose(s, ph(DEVIL_STATIC_T), false));
    }
  });
});

describe('devilStateOf', () => {
  it('maps phase and shove to the pose', () => {
    expect(devilStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(devilStateOf(ph(0.4)).state).toBe('idle');
    expect(devilStateOf(ph(0.4), true).state).toBe('trigger');
    expect(devilStateOf(ph(0.4, 1, 0.75))).toEqual({ state: 'death', fade: 0.25 });
  });
});

describe('Gust path switch (DUST_DEVIL_ENABLED)', () => {
  const armed = ph(0.4);
  const draw = (kind: number, devil?: boolean, phase: TrapPhase = armed, owner: string = DEVIL_OWNER, shove = false): string => {
    const u = recordGfx();
    const g = recordGfx();
    if (devil === undefined) paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, AIR);
    else paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, AIR, undefined, owner, shove, undefined, undefined, undefined, false, -1, devil);
    return JSON.stringify([u.calls, g.calls]);
  };
  const cx = 100 + TRAP_BOX_PX / 2;
  const cy = 200 + TRAP_BOX_PX / 2;
  it('is off in the shipped data, so the default Gust look is unchanged', () => {
    expect(DUST_DEVIL_ENABLED).toBe(false);
    expect(draw(TrapKind.gust)).toBe(draw(TrapKind.gust, false));
    expect(draw(TrapKind.gust, undefined, armed, DEVIL_OWNER)).toBe(draw(TrapKind.gust, false));
  });
  it('flag on: a Cyclonius Gust is the devil, drawn at the box centre', () => {
    expect(draw(TrapKind.gust, true)).not.toBe(draw(TrapKind.gust, false));
    const u = recordGfx();
    const g = recordGfx();
    paintDustDevilTrap(u.gfx, g.gfx, cx, cy, armed, 1, AIR);
    expect(draw(TrapKind.gust, true)).toBe(JSON.stringify([u.calls, g.calls]));
  });
  it('flag on: the right pose per phase', () => {
    const at = (state: DevilState, phase: TrapPhase, fade = 1): string => {
      const u = recordGfx();
      const g = recordGfx();
      paintDustDevil(u.gfx, g.gfx, cx, cy, phase, 1, AIR, state, phase.t === DEVIL_STATIC_T, fade);
      return JSON.stringify([u.calls, g.calls]);
    };
    const cast = ph(0.4, 0.5);
    const dying = ph(0.4, 1, 0.5);
    expect(draw(TrapKind.gust, true, cast)).toBe(at('cast', cast));
    expect(draw(TrapKind.gust, true, armed)).toBe(at('idle', armed));
    expect(draw(TrapKind.gust, true, armed, DEVIL_OWNER, true)).toBe(at('trigger', armed));
    expect(draw(TrapKind.gust, true, dying)).toBe(at('death', dying, 0.5));
    const poses = [at('cast', cast), at('idle', armed), at('trigger', armed), at('death', dying, 0.5)];
    expect(new Set(poses).size).toBe(poses.length);
  });
  it('flag on and reduced motion (frozen clock): the static pose differs from a live clock', () => {
    expect(draw(TrapKind.gust, true, ph(0.4))).not.toBe(draw(TrapKind.gust, true, ph(DEVIL_STATIC_T)));
  });
  it('flag on: a Gust owned by anyone but Cyclonius stays a Gust', () => {
    for (const o of ['fiara', '', CHIME_OWNER, URCHIN_OWNER, MAW_OWNER, LEECH_OWNER]) {
      expect(draw(TrapKind.gust, true, armed, o)).toBe(draw(TrapKind.gust, false));
      expect(draw(TrapKind.gust, true, armed, o, true)).toBe(draw(TrapKind.gust, false));
    }
  });
  it('flag off: the devil owner keeps the Gust look in every phase', () => {
    for (const p of [ph(0.4, 0.5), armed, ph(0.4, 1, 0.5)]) expect(draw(TrapKind.gust, false, p, DEVIL_OWNER, true)).toBe(draw(TrapKind.gust, false, p, ''));
  });
  it('other kinds ignore the flag, even for the devil owner', () => {
    for (const k of [TrapKind.fireBomb, TrapKind.puddle, TrapKind.spike, TrapKind.moth]) expect(draw(k, true)).toBe(draw(k, false));
  });
  it('the leech, maw and urchin hooks still win on their own kinds and owners with the devil flag on', () => {
    const u = (owner: string, kind: number, extra: { leech?: boolean; maw?: boolean; urchin?: boolean }): string => {
      const a = recordGfx();
      const g = recordGfx();
      paintTrap(a.gfx, g.gfx, kind, 100, 200, armed, 1, AIR, extra.leech ?? BRINE_LEECH_ENABLED, owner, false, undefined, extra.maw ?? ASH_MAW_ENABLED, extra.urchin, false, -1, true);
      return JSON.stringify([a.calls, g.calls]);
    };
    expect(u(LEECH_OWNER, TrapKind.puddle, { leech: true })).not.toBe(u(LEECH_OWNER, TrapKind.puddle, { leech: false }));
    expect(u(MAW_OWNER, TrapKind.spike, { maw: true })).not.toBe(u(MAW_OWNER, TrapKind.spike, { maw: false }));
    expect(u(URCHIN_OWNER, TrapKind.spike, { urchin: true })).not.toBe(u(URCHIN_OWNER, TrapKind.spike, { urchin: false }));
  });
  it('the chime hook still wins for its owner with both flags on', () => {
    const a = recordGfx();
    const g = recordGfx();
    paintTrap(a.gfx, g.gfx, TrapKind.gust, 100, 200, armed, 1, AIR, false, CHIME_OWNER, false, false, false, false, true, -1, true);
    const b = recordGfx();
    const h = recordGfx();
    paintTrap(b.gfx, h.gfx, TrapKind.gust, 100, 200, armed, 1, AIR, false, CHIME_OWNER, false, false, false, false, true, -1, false);
    expect(JSON.stringify([a.calls, g.calls])).toBe(JSON.stringify([b.calls, h.calls]));
  });
});
