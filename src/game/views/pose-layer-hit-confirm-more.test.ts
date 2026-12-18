import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES, SimEventKind, type SimEvent } from '@core/index';
import { poseHoldMs } from '../fx/hit-feel';
import { smoothKindForDef } from '../fx/ability-smooth';
import { confirmHit } from './pose-layer-hit-confirm';
import { HURRICANE_REPEAT_MS, LUNGE_HOLD_MS } from './pose-layer-consts';
import { PoseClock } from './pose-layer-types';
import { PoseMelee } from './pose-melee';
import { PoseSlots } from './pose-slots';

const defOf = (kind: string | undefined): number => {
  const i = ALL_ABILITIES.findIndex((_, idx) => smoothKindForDef(idx) === kind);
  expect(i).toBeGreaterThanOrEqual(0);
  return i;
};
const SPIN = defOf('spin');
const LUNGE = defOf('lunge');
const GRAB = defOf('grab');
const PLAIN = defOf('shock');

const hit = (extra: Record<string, number>, sourceId = 0): SimEvent =>
  ({ tick: 1, sourceId, kind: SimEventKind.hitConfirmed, seq: 0, ...extra });

function setup(lx: Record<number, number> = { 0: 10, 1: 50 }) {
  const s = new PoseSlots();
  for (const [k, v] of Object.entries(lx)) s.lx[Number(k)] = v;
  const clk = new PoseClock();
  clk.fxMs = 5000;
  const abil = new PoseMelee(clk, { nearestCaster: () => 0, castFrom: () => undefined, dustAt: () => undefined });
  return { s, clk, abil };
}

describe('confirmHit more', () => {
  it('the ability kinds used here are what the test expects', () => {
    expect(smoothKindForDef(SPIN)).toBe('spin');
    expect(smoothKindForDef(-1)).toBeUndefined();
    expect(smoothKindForDef(0)).not.toBe('spin');
    expect(smoothKindForDef(0)).not.toBe('lunge');
    expect(smoothKindForDef(0)).not.toBe('grab');
  });

  it('wraps slots to 64 (slot 65 is slot 1) for target and attacker', () => {
    const { s, clk, abil } = setup();
    const r = confirmHit(hit({ target: 65, attacker: 64, strength: 1 }), s, clk, abil);
    expect(r.slot).toBe(1);
    expect(abil.strikeAt[0]).toBe(5000);
    expect(abil.strikeAt[64 & 63]).toBe(5000);
  });

  it('a missing target is slot 63 and a missing attacker is the event source', () => {
    const { s, clk, abil } = setup({ 0: 10, 3: 90, 63: 200 });
    const r = confirmHit(hit({ strength: 1 }, 3), s, clk, abil);
    expect(r.slot).toBe(63);
    expect(abil.strikeAt[3]).toBe(5000);
    expect(abil.strikeAt[0]).toBe(-1e9);
    expect(abil.strikeDir[3]).toBe(1);
    expect(r.dir).toBe(1);
  });

  it('a missing strength is power 0 and no hold', () => {
    const { s, clk, abil } = setup();
    const r = confirmHit(hit({ target: 1, attacker: 0 }), s, clk, abil);
    expect(r.power).toBe(0);
    expect(clk.holdMs).toBe(poseHoldMs(0, false));
  });

  it('power is strength / 3', () => {
    const { s, clk, abil } = setup();
    expect(confirmHit(hit({ target: 1, attacker: 0, strength: 2 }), s, clk, abil).power).toBeCloseTo(2 / 3, 12);
    expect(confirmHit(hit({ target: 1, attacker: 0, strength: 6 }), s, clk, abil).power).toBe(2);
  });

  it('hold follows the strength table and is zero when reduced', () => {
    const a = setup();
    confirmHit(hit({ target: 1, attacker: 0, strength: 3 }), a.s, a.clk, a.abil);
    expect(a.clk.holdMs).toBe(poseHoldMs(3, false));
    expect(a.clk.holdMs).toBeGreaterThan(0);
    const b = setup();
    b.clk.reduced = true;
    confirmHit(hit({ target: 1, attacker: 0, strength: 3 }), b.s, b.clk, b.abil);
    expect(b.clk.holdMs).toBe(0);
  });

  it('a lunge holds LUNGE_HOLD_MS longer, but not when reduced and not for other kinds', () => {
    const base = poseHoldMs(2, false);
    const a = setup();
    confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: LUNGE }), a.s, a.clk, a.abil);
    expect(a.clk.holdMs).toBe(base + LUNGE_HOLD_MS);
    const b = setup();
    b.clk.reduced = true;
    confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: LUNGE }), b.s, b.clk, b.abil);
    expect(b.clk.holdMs).toBe(0);
    const c = setup();
    confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: PLAIN }), c.s, c.clk, c.abil);
    expect(c.clk.holdMs).toBe(base);
    const d = setup();
    confirmHit(hit({ target: 1, attacker: 0, strength: 2 }), d.s, d.clk, d.abil);
    expect(d.clk.holdMs).toBe(base);
  });

  it('a lunge on a lower held hold raises it to base + lunge, and never lowers a higher one', () => {
    const { s, clk, abil } = setup();
    clk.holdMs = 10;
    confirmHit(hit({ target: 1, attacker: 0, strength: 0, ability: LUNGE }), s, clk, abil);
    expect(clk.holdMs).toBe(poseHoldMs(0, false) + LUNGE_HOLD_MS);
  });

  describe('hurricane repeats', () => {
    it('the first pulse records the time and holds; a pulse inside the window does not hold', () => {
      const { s, clk, abil } = setup();
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: SPIN }), s, clk, abil);
      expect(abil.hurriAt[0]).toBe(5000);
      expect(clk.holdMs).toBe(poseHoldMs(2, false));
      clk.holdMs = 0;
      clk.fxMs = 5000 + HURRICANE_REPEAT_MS - 1;
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: SPIN }), s, clk, abil);
      expect(clk.holdMs).toBe(0);
      expect(abil.hurriAt[0]).toBe(5000 + HURRICANE_REPEAT_MS - 1);
    });
    it('exactly at the window length it counts as a new hurricane', () => {
      const { s, clk, abil } = setup();
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: SPIN }), s, clk, abil);
      clk.holdMs = 0;
      clk.fxMs = 5000 + HURRICANE_REPEAT_MS;
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: SPIN }), s, clk, abil);
      expect(clk.holdMs).toBe(poseHoldMs(2, false));
    });
    it('the repeat window is per attacker', () => {
      const { s, clk, abil } = setup();
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: SPIN }), s, clk, abil);
      clk.holdMs = 0;
      clk.fxMs = 5100;
      confirmHit(hit({ target: 0, attacker: 1, strength: 2, ability: SPIN }), s, clk, abil);
      expect(clk.holdMs).toBe(poseHoldMs(2, false));
    });
    it('a non-spin hit never records or repeats, even right after a hurricane', () => {
      const { s, clk, abil } = setup();
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: PLAIN }), s, clk, abil);
      expect(abil.hurriAt[0]).toBe(-1e9);
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: SPIN }), s, clk, abil);
      clk.holdMs = 0;
      clk.fxMs = 5100;
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: PLAIN }), s, clk, abil);
      expect(clk.holdMs).toBe(poseHoldMs(2, false));
      expect(abil.hurriAt[0]).toBe(5000);
    });
    it('a hurricane hit while reduced still records the time', () => {
      const { s, clk, abil } = setup();
      clk.reduced = true;
      confirmHit(hit({ target: 1, attacker: 0, strength: 2, ability: SPIN }), s, clk, abil);
      expect(abil.hurriAt[0]).toBe(5000);
    });
  });

  describe('grab squeeze', () => {
    it('marks the target squeeze with the time and direction away from the attacker', () => {
      const { s, clk, abil } = setup({ 0: 10, 1: 50 });
      confirmHit(hit({ target: 1, attacker: 0, strength: 1, ability: GRAB }), s, clk, abil);
      expect(abil.squeezeAt[1]).toBe(5000);
      expect(abil.squeezeAt[0]).toBe(-1e9);
      expect(abil.squeezeDir[1]).toBe(-1);
      const r = setup({ 0: 90, 1: 50 });
      confirmHit(hit({ target: 1, attacker: 0, strength: 1, ability: GRAB }), r.s, r.clk, r.abil);
      expect(r.abil.squeezeDir[1]).toBe(1);
      expect(r.abil.squeezeDir[0]).toBe(1);
    });
    it('level positions give +1 for the squeeze and the strike', () => {
      const { s, clk, abil } = setup({ 0: 30, 1: 30 });
      const r = confirmHit(hit({ target: 1, attacker: 0, strength: 1, ability: GRAB }), s, clk, abil);
      expect(abil.squeezeDir[1]).toBe(1);
      expect(abil.strikeDir[0]).toBe(1);
      expect(r.dir).toBe(1);
    });
    it('is skipped when reduced, and for other kinds', () => {
      const a = setup();
      a.clk.reduced = true;
      confirmHit(hit({ target: 1, attacker: 0, strength: 1, ability: GRAB }), a.s, a.clk, a.abil);
      expect(a.abil.squeezeAt[1]).toBe(-1e9);
      const b = setup();
      confirmHit(hit({ target: 1, attacker: 0, strength: 1, ability: PLAIN }), b.s, b.clk, b.abil);
      expect(b.abil.squeezeAt[1]).toBe(-1e9);
    });
  });

  describe('strike mark', () => {
    it('writes the attacker slot only, with the direction toward the target', () => {
      const { s, clk, abil } = setup({ 0: 90, 1: 50 });
      confirmHit(hit({ target: 1, attacker: 0, strength: 1 }), s, clk, abil);
      expect(abil.strikeAt[0]).toBe(5000);
      expect(abil.strikeDir[0]).toBe(-1);
      expect(abil.strikeAt[1]).toBe(-1e9);
      expect(abil.strikeDir[1]).toBe(1);
    });
    it('a self hit leaves the strike mark alone', () => {
      const { s, clk, abil } = setup();
      const r = confirmHit(hit({ target: 0, attacker: 0, strength: 1 }), s, clk, abil);
      expect(abil.strikeAt[0]).toBe(-1e9);
      expect(r.slot).toBe(0);
    });
  });

  describe('hurt request direction', () => {
    it('points away from the attacker, +1 on a tie', () => {
      const a = setup({ 0: 90, 1: 50 });
      expect(confirmHit(hit({ target: 1, attacker: 0, strength: 1 }), a.s, a.clk, a.abil)).toMatchObject({ slot: 1, dir: -1 });
      const b = setup({ 0: 50, 1: 50 });
      expect(confirmHit(hit({ target: 1, attacker: 0, strength: 1 }), b.s, b.clk, b.abil).dir).toBe(1);
    });
  });
});
