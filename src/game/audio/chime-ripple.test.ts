import { describe, expect, it } from 'vitest';
import { TrapKind } from '@core/index';
import { CUES, ChimeRippleWatch, NOISE, chimeRipples, type RippleTrap } from './arcade-cues';

const gust = (ringIn?: number): RippleTrap => ({ kind: TrapKind.gust, ...(ringIn !== undefined && { ringIn }) });

describe('Resonance Chime ripple cue', () => {
  it('is a short soft synth cue (no noise, quiet)', () => {
    for (const [w, , , ms, g, d = 0] of CUES.chimeRipple) {
      expect(w).not.toBe(NOISE);
      expect(g).toBeLessThanOrEqual(0.15);
      expect(ms + d).toBeLessThanOrEqual(400);
    }
  });

  it('fires once on stage 1 to stage 2 and not on later frames', () => {
    const w = new ChimeRippleWatch();
    expect(w.step([gust()])).toBe(false);
    expect(w.step([gust(50)])).toBe(true);
    expect(w.step([gust(49)])).toBe(false);
    expect(w.step([gust(1)])).toBe(false);
  });

  it('fires again for a later chime after the first is gone', () => {
    const w = new ChimeRippleWatch();
    w.step([gust(50)]);
    w.step([]);
    expect(w.step([gust(50)])).toBe(true);
  });

  it('is silent for other trap kinds and with no trap or no view', () => {
    const w = new ChimeRippleWatch();
    expect(w.step([{ kind: TrapKind.fireBomb }, { kind: TrapKind.puddle }, { kind: TrapKind.spike }])).toBe(false);
    expect(w.step([{ kind: TrapKind.spike, ringIn: 20 }])).toBe(false);
    expect(w.step([])).toBe(false);
    expect(w.step(undefined)).toBe(false);
    expect(w.step([gust()])).toBe(false);
  });
});

describe('chimeRipples (render view to ripple watch input)', () => {
  const view = (rings: number[]): { traps: number[]; trapRing: number[] } => ({
    traps: rings.flatMap(() => [TrapKind.gust, 0, 0, 0, 0, 0]),
    trapRing: rings,
  });

  it('sets ringIn only where trapRing >= 0, and the watch rings once on stage 2', () => {
    const w = new ChimeRippleWatch();
    expect(chimeRipples(undefined)).toBeUndefined();
    expect(w.step(chimeRipples(view([-1, -1])))).toBe(false);
    const on = chimeRipples(view([-1, 50]));
    expect(on?.[0]?.ringIn).toBeUndefined();
    expect(on?.[1]?.ringIn).toBe(50);
    expect(w.step(on)).toBe(true);
    expect(w.step(chimeRipples(view([-1, 49])))).toBe(false);
  });

  it('flag off (every entry -1): no ripple ever', () => {
    const w = new ChimeRippleWatch();
    for (let i = 0; i < 20; i++) expect(w.step(chimeRipples(view([-1, -1, -1])))).toBe(false);
  });
});
