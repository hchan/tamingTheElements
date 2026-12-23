import { describe, expect, it } from 'vitest';
import { AMBIENT_STATES, type AmbientSample } from '../fx/ambient-weather';
import { ambientBadge, ambientHud } from './ambient-badge';

// Moved from tests/e2e/weather-d5-badge.spec.ts (e2e-trophy-move-weather-overlap-1223): label shape, fade range and the
// reduced-motion / cast rules, with expected values worked out by hand (blend is per mille, 1000 = settled).
const NON_CLEAR = Object.values(AMBIENT_STATES).flat();

describe('SKY badge label and fade (weather-d5-badge.spec)', () => {
  it('every label reads SKY plus capital words, and a settled sky has alpha 1 (> 0)', () => {
    for (const st of NON_CLEAR) {
      const b = ambientBadge({ state: st, prev: st, blend: 1000 }, false, false);
      expect(b?.label, st).toMatch(/^SKY [A-Z ]+$/);
      expect(b?.alpha, st).toBe(1);
    }
  });
  it('fades in with the crossfade: alpha 0.5..1 (exclusive) for blends 500..999, 0.5 + blend/2000', () => {
    for (const blend of [500, 600, 750, 999]) {
      const b = ambientBadge({ state: 'rain', prev: 'clear', blend }, false, false);
      expect(b?.alpha, String(blend)).toBeCloseTo(0.5 + blend / 2000, 9);
      expect(b?.alpha ?? 0).toBeGreaterThanOrEqual(0.5);
      expect(b?.alpha ?? 1).toBeLessThan(1);
    }
    expect(ambientBadge({ state: 'rain', prev: 'clear', blend: 1000 }, false, false)?.alpha).toBe(1);
  });
  it('reduced motion is fully opaque at every mid-crossfade blend', () => {
    for (const blend of [500, 750, 999]) expect(ambientBadge({ state: 'fog', prev: 'clear', blend }, false, true)?.alpha, String(blend)).toBe(1);
  });
  it('a cast weather (setWeather) replaces the badge, and the badge returns when it ends', () => {
    const s: AmbientSample = { state: 'storm', prev: 'storm', blend: 1000 };
    const step = ambientHud();
    expect(step(s, false, false).badge?.label).toBe('SKY STORM');
    expect(step(s, true, false).badge).toBeUndefined();
    expect(step(s, false, false).badge?.label).toBe('SKY STORM');
  });
});
