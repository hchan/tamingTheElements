import { describe, expect, it } from 'vitest';
import type { IdleMotifKind } from '../platform/idle-look';
import { ECHO_GHOST_JITTER, ECHO_GHOST_PERIOD, ECHO_GHOST_SPAN, echoGhostDue, MOTIF_MAX_OY_PX, MOTIF_MAX_ROT_DEG, MOTIF_MIN_ALPHA, MOTIF_MS, applyIdleMotif, wave } from './idle-motif';
import { MOVE_IN_TAU_MS, follow, type Pose } from './pose-math';
import { freshPose as fresh } from './pose-math-kit';
import { idleLookOf } from '../platform/idle-look';

describe('idle motif fade when a walk starts', () => {
  // The pose layer eases the move cue in with MOVE_IN_TAU_MS and weights the motif by (1 - move); the e2e spec
  // (idle-motif.spec.ts) samples from 400 ms into a walk and expects motifRot < 0.5.
  it('sway is under 0.02 deg by 400 ms into a walk, at any frame rate and any wave phase', () => {
    for (const dt of [16, 20, 33, 50]) {
      let m = 0;
      for (let t = 0; t < 400; t += dt) m += (1 - m) * follow(dt, MOVE_IN_TAU_MS);
      for (let ms = 0; ms < MOTIF_MS.sway; ms += 40) {
        const p = fresh();
        applyIdleMotif(p, 'sway', ms, 1 - m, false, false);
        expect(Math.abs(p.rot)).toBeLessThan(0.02);
      }
    }
  });
});

const KINDS: IdleMotifKind[] = ['hover', 'heave', 'wingFlex', 'sway', 'wobble', 'pulse'];

describe('wave', () => {
  it('stays in -1..1 and is periodic', () => {
    for (let t = -2; t < 3; t += 0.037) {
      expect(wave(t)).toBeGreaterThanOrEqual(-1);
      expect(wave(t)).toBeLessThanOrEqual(1);
      expect(wave(t + 1)).toBeCloseTo(wave(t), 9);
    }
  });
});

describe('applyIdleMotif amplitude bounds', () => {
  it('rotation, lift and alpha stay inside the bounds for every motif over a full period', () => {
    for (const kind of KINDS) {
      for (const boxed of [false, true]) {
        for (let ms = 0; ms < MOTIF_MS[kind] * 2; ms += 17) {
          const p = fresh();
          applyIdleMotif(p, kind, ms, 1, false, boxed);
          expect(Math.abs(p.rot), kind).toBeLessThanOrEqual(MOTIF_MAX_ROT_DEG);
          expect(Math.abs(p.oy), kind).toBeLessThanOrEqual(MOTIF_MAX_OY_PX);
          expect(p.alpha, kind).toBeGreaterThanOrEqual(MOTIF_MIN_ALPHA);
          expect(p.alpha, kind).toBeLessThanOrEqual(1);
          expect(Math.abs(p.ox), kind).toBe(0);
        }
      }
    }
  });
  it('does something visible for each motif', () => {
    for (const kind of KINDS) {
      let moved = false;
      for (let ms = 0; ms < MOTIF_MS[kind]; ms += 50) {
        const p = fresh();
        applyIdleMotif(p, kind, ms, 1, false, false);
        if (p.rot !== 0 || p.oy !== 0 || p.alpha !== 1 || p.sx !== 1 || p.sy !== 1) moved = true;
      }
      expect(moved, kind).toBe(true);
    }
  });
  it('boxed rigs keep sx and sy at 1', () => {
    for (const kind of KINDS) {
      for (let ms = 0; ms < MOTIF_MS[kind]; ms += 50) {
        const p = fresh();
        applyIdleMotif(p, kind, ms, 1, false, true);
        expect(p.sx, kind).toBe(1);
        expect(p.sy, kind).toBe(1);
      }
    }
  });
  it('unboxed wobble does scale, within 1.5 percent', () => {
    const p = fresh();
    applyIdleMotif(p, 'wobble', 0, 1, false, false);
    expect(p.sx).not.toBe(1);
    expect(Math.abs(p.sx - 1)).toBeLessThanOrEqual(0.0151);
    expect(Math.abs(p.sy - 1)).toBeLessThanOrEqual(0.0151);
  });
});

describe('applyIdleMotif adds nothing', () => {
  const idle = (p: Pose): boolean => p.sx === 1 && p.sy === 1 && p.rot === 0 && p.ox === 0 && p.oy === 0 && p.alpha === 1;
  it('under reduced motion', () => {
    for (const kind of KINDS) {
      const p = fresh();
      applyIdleMotif(p, kind, 600, 1, true, false);
      expect(idle(p), kind).toBe(true);
    }
  });
  it('while walking (stand 0)', () => {
    for (const kind of KINDS) {
      const p = fresh();
      applyIdleMotif(p, kind, 600, 0, false, false);
      expect(idle(p), kind).toBe(true);
    }
  });
  it('for the none motif or a zero amount', () => {
    const a = fresh();
    applyIdleMotif(a, 'none', 600, 1, false, false);
    const b = fresh();
    applyIdleMotif(b, 'sway', 600, 1, false, false, 0);
    expect(idle(a) && idle(b)).toBe(true);
  });
  it('scales with how much the hero is standing', () => {
    const full = fresh();
    const half = fresh();
    applyIdleMotif(full, 'sway', MOTIF_MS.sway / 2, 1, false, false);
    applyIdleMotif(half, 'sway', MOTIF_MS.sway / 2, 0.5, false, false);
    expect(Math.abs(half.rot)).toBeCloseTo(Math.abs(full.rot) / 2, 9);
  });
});

describe('echoGhostDue', () => {
  const starts = (salt: number, ticks: number): number[] => {
    const out: number[] = [];
    for (let t = 0; t < ticks; t++) if (echoGhostDue(t, salt) && !echoGhostDue(t - 1, salt)) out.push(t);
    return out;
  };
  it('opens one window per period, inside the jitter, 3 ticks long', () => {
    const s = starts(0, ECHO_GHOST_PERIOD * 20);
    expect(s.length).toBe(20);
    s.forEach((t, n) => {
      expect(t - n * ECHO_GHOST_PERIOD).toBeGreaterThanOrEqual(0);
      expect(t - n * ECHO_GHOST_PERIOD).toBeLessThan(ECHO_GHOST_JITTER);
    });
    let on = 0;
    for (let t = 0; t < ECHO_GHOST_PERIOD * 20; t++) if (echoGhostDue(t, 0)) on++;
    expect(on).toBe(20 * ECHO_GHOST_SPAN);
  });
  it('is deterministic, varies by salt, and never fires before tick 0', () => {
    expect(starts(1, 1000)).toEqual(starts(1, 1000));
    expect(starts(0, 2000)).not.toEqual(starts(1, 2000));
    expect(echoGhostDue(-5, 0)).toBe(false);
  });
});

// Replaces tests/e2e/idle-motif.spec.ts (standing treenoc sways, sindarosa flexes its wings; bounds, not pixels).
describe('standing peaks of the hero motifs (literals, not derived from the code)', () => {
  const sweep = (kind: IdleMotifKind, f: (p: Pose) => number): { min: number; max: number } => {
    let min = Infinity;
    let max = -Infinity;
    for (let ms = 0; ms < MOTIF_MS[kind]; ms += 10) {
      const p = fresh();
      applyIdleMotif(p, kind, ms, 1, false, false);
      min = Math.min(min, f(p));
      max = Math.max(max, f(p));
    }
    return { min, max };
  };
  it('treenoc and sindarosa resolve to the sway and wingFlex motifs', () => {
    expect(idleLookOf('treenoc', 'earth').motif).toBe('sway');
    expect(idleLookOf('sindarosa', 'fire').motif).toBe('wingFlex');
  });
  it('sway swings the full 1.5 degrees each way (above the e2e floor 0.1, within its cap 1.5)', () => {
    const r = sweep('sway', (p) => p.rot);
    expect(r.max).toBeCloseTo(1.5, 6);
    expect(r.min).toBeCloseTo(-1.5, 6);
  });
  it('wingFlex rocks +-0.8 degrees and lifts 0 to 1.2 px (above the e2e floor 0.05, within the 1.5 caps)', () => {
    const rot = sweep('wingFlex', (p) => p.rot);
    expect(rot.max).toBeCloseTo(0.8, 6);
    expect(rot.min).toBeCloseTo(-0.8, 6);
    const oy = sweep('wingFlex', (p) => p.oy);
    expect(oy.max).toBeCloseTo(0, 6);
    expect(oy.min).toBeCloseTo(-1.2, 6);
  });
});
