import { describe, expect, it } from 'vitest';
import { TrapKind } from '@core/index';
import { CUES, ChimeRippleWatch, NOISE, type RippleTrap } from './arcade-cues';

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
