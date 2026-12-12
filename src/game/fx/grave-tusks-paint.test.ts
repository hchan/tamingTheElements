import { describe, expect, it } from 'vitest';
import { TUSKS_STATIC_T, paintGraveTusks, paintGraveTusksTrap, tusksPose, tusksStateOf, type TusksState } from './grave-tusks-paint';
import type { TrapPhase } from './trap-fx';
import { recordGfx } from './record-gfx-testkit';

const ph = (t: number, arm = 1, urgency = 0): TrapPhase => ({ arm, t, urgency });
const EARTH = 0x8a6a3a;
const STATES: TusksState[] = ['cast', 'idle', 'trigger', 'death'];

const draw = (state: TusksState, phase: TrapPhase, reduced = false, fade = 1): string => {
  const u = recordGfx();
  const g = recordGfx();
  paintGraveTusks(u.gfx, g.gfx, 100, 200, phase, 1, EARTH, state, reduced, fade);
  return JSON.stringify([u.calls, g.calls]);
};

describe('tusksPose', () => {
  it('cast heaves the soil with arm and shows no tusks', () => {
    expect(tusksPose('cast', ph(0.4, 0.1)).heave).toBeLessThan(tusksPose('cast', ph(0.4, 1)).heave);
    expect(tusksPose('cast', ph(0.4, 0.5)).rise).toBe(0);
  });
  it('idle shows tusk tips and a dust shiver that moves with the clock', () => {
    expect(tusksPose('idle', ph(0.4)).rise).toBeGreaterThan(0);
    expect(tusksPose('idle', ph(0.4)).rise).toBeLessThan(tusksPose('trigger', ph(0.4)).rise);
    expect(tusksPose('idle', ph(0.4)).dust).not.toBe(tusksPose('idle', ph(0.9)).dust);
  });
  it('trigger bursts the tusks fully up', () => {
    expect(tusksPose('trigger', ph(0.4)).rise).toBe(1);
  });
  it('death crumbles to rubble and fades, and only death fades', () => {
    expect(tusksPose('death', ph(0.4), false, 0.25).alpha).toBe(0.25);
    expect(tusksPose('death', ph(0.4), false, 0).alpha).toBe(0);
    expect(tusksPose('death', ph(0.4)).rubble).toBe(1);
    expect(tusksPose('idle', ph(0.4), false, 0).alpha).toBe(1);
  });
  it('reduced motion gives one static pose in every state, whatever the clock', () => {
    for (const s of STATES) {
      expect(tusksPose(s, ph(0.4), true)).toEqual(tusksPose(s, ph(7.7), true));
      expect(tusksPose(s, ph(0.4), true)).toEqual(tusksPose(s, ph(TUSKS_STATIC_T), false));
    }
  });
});

describe('tusksStateOf', () => {
  it('maps phase to the pose', () => {
    expect(tusksStateOf(ph(0.4, 0.5)).state).toBe('cast');
    expect(tusksStateOf(ph(0.4)).state).toBe('idle');
    expect(tusksStateOf(ph(0.4, 1, 0.75))).toEqual({ state: 'death', fade: 0.25 });
    expect(tusksStateOf(ph(0.4), true).state).toBe('trigger');
  });
});

describe('paintGraveTusks', () => {
  it('draws something different for each pose', () => {
    const seen = new Set(STATES.map((s) => draw(s, ph(0.4, s === 'cast' ? 0.5 : 1), false, 0.5)));
    expect(seen.size).toBe(STATES.length);
  });
  it('the cast pose draws no tusk triangles, the burst does', () => {
    expect(draw('cast', ph(0.4, 0.5)).includes('fillTriangle')).toBe(false);
    expect(draw('trigger', ph(0.4)).includes('fillTriangle')).toBe(true);
  });
  it('a fully faded death draws at zero alpha', () => {
    const u = recordGfx<number>();
    const g = recordGfx<number>();
    paintGraveTusks(u.gfx, g.gfx, 0, 0, ph(0.4), 1, EARTH, 'death', false, 0);
    const fills = [...u.calls, ...g.calls].filter((x) => x.fn === 'fillStyle');
    expect(fills.length).toBeGreaterThan(0);
    for (const c of fills) expect(c.args[1]).toBe(0);
  });
  it('reduced motion: the clock no longer moves the picture', () => {
    expect(draw('idle', ph(0.4), true)).toBe(draw('idle', ph(7.7), true));
    expect(draw('idle', ph(0.4))).not.toBe(draw('idle', ph(0.9)));
  });
  it('the trap-shaped wrapper picks the pose from the phase and honours the frozen clock', () => {
    const wrap = (phase: TrapPhase): string => {
      const u = recordGfx();
      const g = recordGfx();
      paintGraveTusksTrap(u.gfx, g.gfx, 100, 200, phase, 1, EARTH);
      return JSON.stringify([u.calls, g.calls]);
    };
    expect(wrap(ph(0.4, 0.5))).toBe(draw('cast', ph(0.4, 0.5)));
    expect(wrap(ph(TUSKS_STATIC_T))).toBe(draw('idle', ph(TUSKS_STATIC_T), true));
    expect(wrap(ph(0.4, 1, 0.5))).toBe(draw('death', ph(0.4, 1, 0.5), false, 0.5));
  });
});
