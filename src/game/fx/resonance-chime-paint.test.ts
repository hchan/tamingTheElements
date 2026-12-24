import { describe, expect, it } from 'vitest';
import { ASH_MAW_ENABLED, BRINE_LEECH_ENABLED, CHIME_OWNER, LEECH_OWNER, MAW_OWNER, RESONANCE_CHIME_ENABLED, TRAP_BOX_PX, TrapKind, URCHIN_OWNER } from '@core/index';
import { CHIME_GAP_TICKS, CHIME_STATIC_T, chimePose, chimeStateOf, paintResonanceChime, paintResonanceChimeTrap, type ChimeState } from './resonance-chime-paint';
import { paintTrap } from './trap-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const AIR = 0xb8d8c8;
const STATES: ChimeState[] = ['cast', 'idle', 'ring1', 'ring2', 'death'];

describe('chimePose', () => {
  it('cast grows with arm and shimmers less than idle', () => {
    expect(chimePose('cast', ph(0.4, 0.1)).size).toBeLessThan(chimePose('cast', ph(0.4, 1)).size);
    expect(chimePose('cast', ph(0.4, 0.5)).shimmer).toBeLessThan(chimePose('idle', ph(0.4)).shimmer);
  });
  it('idle hangs and shimmers with the clock, no sound rings', () => {
    expect(chimePose('idle', ph(0.4)).ring).toBe(0);
    expect(chimePose('idle', ph(0.4)).shimmer).toBeGreaterThan(0);
    expect(chimePose('idle', ph(0.4)).shimmer).not.toBe(chimePose('idle', ph(0.9)).shimmer);
  });
  it('ring1 ripple closes in as ringIn falls; ring2 is stronger and wider', () => {
    expect(chimePose('ring1', ph(0.4), false, 1, CHIME_GAP_TICKS).ripple).toBe(0);
    expect(chimePose('ring1', ph(0.4), false, 1, 10).ripple).toBeGreaterThan(chimePose('ring1', ph(0.4), false, 1, 40).ripple);
    expect(chimePose('ring2', ph(0.4)).ring).toBeGreaterThan(chimePose('ring1', ph(0.4)).ring);
    expect(chimePose('ring2', ph(0.4)).reach).toBeGreaterThan(chimePose('ring1', ph(0.4)).reach);
  });
  it('death fades; only death fades', () => {
    expect(chimePose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(chimePose('death', ph(0.4), false, 0).alpha).toBe(0);
    for (const s of ['cast', 'idle', 'ring1', 'ring2'] as ChimeState[]) expect(chimePose(s, ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of STATES) {
      expect(chimePose(s, ph(0.4), true)).toEqual(chimePose(s, ph(7.7), true));
      expect(chimePose(s, ph(0.4), true)).toEqual(chimePose(s, ph(CHIME_STATIC_T), false));
    }
  });
});

describe('chimeStateOf', () => {
  it('maps phase, burst and ringIn to the pose', () => {
    expect(chimeStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(chimeStateOf(ph(0.4)).state).toBe('idle');
    expect(chimeStateOf(ph(0.4), false, 30).state).toBe('ring1');
    expect(chimeStateOf(ph(0.4), true, 0).state).toBe('ring2');
    expect(chimeStateOf(ph(0.4, 1, 0.75))).toEqual({ state: 'death', fade: 0.25 });
  });
});

describe('Gust path switch (RESONANCE_CHIME_ENABLED)', () => {
  const armed = ph(0.4);
  const draw = (kind: number, chime?: boolean, phase: TrapPhase = armed, owner: string = CHIME_OWNER, burst = false, ringIn = -1): string => {
    const u = recordGfx();
    const g = recordGfx();
    if (chime === undefined) paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, AIR, undefined, owner);
    else paintTrap(u.gfx, g.gfx, kind, 100, 200, phase, 1, AIR, undefined, owner, burst, undefined, undefined, undefined, chime, ringIn);
    return JSON.stringify([u.calls, g.calls]);
  };
  const cx = 100 + TRAP_BOX_PX / 2;
  const cy = 200 + TRAP_BOX_PX / 2;
  it('is on in the shipped data, so the default Echo Gust is the chime and others keep the plain Gust', () => {
    expect(RESONANCE_CHIME_ENABLED).toBe(true);
    expect(draw(TrapKind.gust, undefined, armed, CHIME_OWNER)).toBe(draw(TrapKind.gust, true));
    expect(draw(TrapKind.gust, undefined, armed, 'zephra')).toBe(draw(TrapKind.gust, false, armed, 'zephra'));
  });
  it('flag on: an Echo Gust is the chime, drawn at the box centre', () => {
    expect(draw(TrapKind.gust, true)).not.toBe(draw(TrapKind.gust, false));
    const u = recordGfx();
    const g = recordGfx();
    paintResonanceChimeTrap(u.gfx, g.gfx, cx, cy, armed, 1, AIR);
    expect(draw(TrapKind.gust, true)).toBe(JSON.stringify([u.calls, g.calls]));
  });
  it('flag on: the right pose per phase and stage', () => {
    const at = (state: ChimeState, phase: TrapPhase, fade = 1, ringIn = -1): string => {
      const u = recordGfx();
      const g = recordGfx();
      paintResonanceChime(u.gfx, g.gfx, cx, cy, phase, 1, AIR, state, phase.t === CHIME_STATIC_T, fade, ringIn);
      return JSON.stringify([u.calls, g.calls]);
    };
    const cast = ph(0.4, 0.5);
    expect(draw(TrapKind.gust, true, cast)).toBe(at('cast', cast));
    expect(draw(TrapKind.gust, true, armed)).toBe(at('idle', armed));
    expect(draw(TrapKind.gust, true, armed, CHIME_OWNER, false, 30)).toBe(at('ring1', armed, 1, 30));
    expect(draw(TrapKind.gust, true, armed, CHIME_OWNER, true, 0)).toBe(at('ring2', armed, 1, 0));
    const dying = ph(0.4, 1, 0.5);
    expect(draw(TrapKind.gust, true, dying)).toBe(at('death', dying, 0.5));
    const poses = [at('cast', cast), at('idle', armed), at('ring1', armed, 1, 30), at('ring2', armed, 1, 0), at('death', dying, 0.5)];
    expect(new Set(poses).size).toBe(poses.length);
  });
  it('flag on and reduced motion (frozen clock): the static pose differs from a live clock', () => {
    expect(draw(TrapKind.gust, true, ph(0.4))).not.toBe(draw(TrapKind.gust, true, ph(CHIME_STATIC_T)));
  });
  it('flag on: a Gust owned by anyone but Echo stays a Gust', () => {
    for (const o of ['fiara', '', URCHIN_OWNER, MAW_OWNER, LEECH_OWNER]) {
      expect(draw(TrapKind.gust, true, armed, o)).toBe(draw(TrapKind.gust, false));
      expect(draw(TrapKind.gust, true, armed, o, true, 30)).toBe(draw(TrapKind.gust, false));
    }
  });
  it('flag off: the chime owner keeps the Gust look in every phase and stage', () => {
    for (const p of [ph(0.4, 0.5), armed, ph(0.4, 1, 0.5)]) expect(draw(TrapKind.gust, false, p, CHIME_OWNER, true, 30)).toBe(draw(TrapKind.gust, false, p, ''));
  });
  it('other kinds ignore the flag, even for the chime owner', () => {
    for (const k of [TrapKind.fireBomb, TrapKind.puddle, TrapKind.spike, TrapKind.moth]) expect(draw(k, true)).toBe(draw(k, false));
  });
  it('the leech, maw and urchin hooks still win on their own kinds and owners with the chime flag on', () => {
    const u = (owner: string, kind: number, extra: { leech?: boolean; maw?: boolean; urchin?: boolean }): string => {
      const a = recordGfx();
      const g = recordGfx();
      paintTrap(a.gfx, g.gfx, kind, 100, 200, armed, 1, AIR, extra.leech ?? BRINE_LEECH_ENABLED, owner, false, undefined, extra.maw ?? ASH_MAW_ENABLED, extra.urchin, true);
      return JSON.stringify([a.calls, g.calls]);
    };
    expect(u(LEECH_OWNER, TrapKind.puddle, { leech: true })).not.toBe(u(LEECH_OWNER, TrapKind.puddle, { leech: false }));
    expect(u(MAW_OWNER, TrapKind.spike, { maw: true })).not.toBe(u(MAW_OWNER, TrapKind.spike, { maw: false }));
    expect(u(URCHIN_OWNER, TrapKind.spike, { urchin: true })).not.toBe(u(URCHIN_OWNER, TrapKind.spike, { urchin: false }));
  });
});
