import { describe, expect, it } from 'vitest';
import { AMBIENT_STATES, BLEND_FULL, CROSSFADE_TICKS, ambientAt } from './ambient-weather';
import { CastDuck, PHASE_FADE_MS, PhaseFade, STATE_INTENSITY, ambientWeight, stageParticleKind } from './ambient-weather-view';

/** First tick (after the opening clear) where water's ambient is a non-clear state. */
function firstRainTick(seed: number): number {
  let t = 0;
  while (ambientAt('water', seed, t).state === 'clear') t++;
  return t;
}

describe('ambientWeight', () => {
  it('mixes prev and state intensity by the blend; reduced motion snaps to the state', () => {
    const t = firstRainTick(3);
    const mid = ambientAt('water', 3, t + CROSSFADE_TICKS / 2);
    expect(mid.blend).toBe(BLEND_FULL / 2);
    expect(ambientWeight(mid, false)).toBeCloseTo(STATE_INTENSITY[mid.state] / BLEND_FULL / 2);
    expect(ambientWeight(mid, true)).toBe(STATE_INTENSITY[mid.state] / BLEND_FULL);
    expect(ambientWeight(ambientAt('water', 3, 0), false)).toBe(0);
  });
});

describe('PhaseFade (phase transitions)', () => {
  it('eases in over PHASE_FADE_MS, eases out when inactive, and snaps under reduced motion', () => {
    const f = new PhaseFade();
    expect(f.step(0, true, false)).toBe(0);
    expect(f.step(PHASE_FADE_MS / 2, true, false)).toBe(BLEND_FULL / 2);
    expect(f.step(PHASE_FADE_MS, true, false)).toBe(BLEND_FULL);
    expect(f.step(PHASE_FADE_MS / 4, false, false)).toBe(BLEND_FULL * 0.75);
    expect(f.step(PHASE_FADE_MS, false, false)).toBe(0);
    expect(f.step(16, true, true)).toBe(BLEND_FULL);
    expect(f.step(16, false, true)).toBe(0);
    expect(f.step(Number.NaN, true, false)).toBe(BLEND_FULL);
  });
});

describe('CastDuck (cast weather wins)', () => {
  it('fades to 0 while a cast is up and back in after it ends', () => {
    const d = new CastDuck();
    expect(d.step(100, false, false)).toBe(BLEND_FULL);
    expect(d.step(100 + CROSSFADE_TICKS / 2, true, false)).toBe(BLEND_FULL / 2);
    expect(d.step(100 + CROSSFADE_TICKS, true, false)).toBe(0);
    expect(d.step(100 + 2 * CROSSFADE_TICKS, true, false)).toBe(0);
    expect(d.step(100 + 2.5 * CROSSFADE_TICKS, false, false)).toBe(BLEND_FULL / 2);
    expect(d.step(100 + 4 * CROSSFADE_TICKS, false, false)).toBe(BLEND_FULL);
    // After the cast the weight follows the schedule's own tick (its clock kept running), not a paused one.
    const t = firstRainTick(3) + 400;
    expect(ambientWeight(ambientAt('water', 3, t), false) * d.step(t, false, false)).toBeGreaterThan(0);
  });

  it('reduced motion has no fade; a backward tick snaps; the same tick sequence gives the same output', () => {
    const d = new CastDuck();
    d.step(500, false, true);
    expect(d.step(501, true, true)).toBe(0);
    expect(d.step(502, false, true)).toBe(BLEND_FULL);
    const run = (): number[] => {
      const c = new CastDuck();
      return [10, 40, 80, 120, 60, 61, 200].map((t, i) => c.step(t, i % 3 === 1, false));
    };
    expect(run()).toEqual(run());
    const c = new CastDuck();
    c.step(300, true, false);
    c.step(310, true, false);
    expect(c.step(5, false, false)).toBe(BLEND_FULL);
  });

  it('void has no ambient states', () => {
    expect(AMBIENT_STATES.void).toEqual([]);
  });
});

describe('stageParticleKind (no doubled particles)', () => {
  it('yields to the overlay layers of any state that has them, and runs when the overlay is clear', () => {
    for (const state of Object.values(AMBIENT_STATES).flat()) expect(stageParticleKind(2, 0.5, state, false)).toBe(0);
    expect(stageParticleKind(2, 0.5, 'clear', false)).toBe(2);
    expect(stageParticleKind(2, 0, 'clear', false)).toBe(0);
    // Reduced motion: the overlay draws nothing, so the stage kind keeps its still look.
    expect(stageParticleKind(2, 0.5, 'rain', true)).toBe(2);
  });
});
