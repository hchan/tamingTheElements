import { describe, expect, it } from 'vitest';
import { LUMINANCE_PHASES, luminancePhaseIndexAt, type LuminancePhase } from '@core/index';
import { HALF_CYCLE_TICKS, LIGHT_BLEND_FULL, LIGHT_CROSSFADE_TICKS, PHASE_TINTS, darkness, lightPhaseAt, lightTint, phaseTint, type SkyTint } from './light-cycle';

describe('lightPhaseAt', () => {
  it('starts at day, settled', () => {
    expect(lightPhaseAt(7, 0)).toEqual({ phase: 'day', blend: LIGHT_BLEND_FULL });
  });
  it('flips at the half cycle and back at the full cycle', () => {
    expect(lightPhaseAt(7, HALF_CYCLE_TICKS - 1).phase).toBe('day');
    expect(lightPhaseAt(7, HALF_CYCLE_TICKS).phase).toBe('night');
    expect(lightPhaseAt(7, 2 * HALF_CYCLE_TICKS - 1).phase).toBe('night');
    expect(lightPhaseAt(7, 2 * HALF_CYCLE_TICKS).phase).toBe('day');
  });
  it('blend rises monotone 0..1000 through the crossfade', () => {
    let prev = -1;
    for (let i = 0; i <= LIGHT_CROSSFADE_TICKS; i++) {
      const b = lightPhaseAt(1, HALF_CYCLE_TICKS + i).blend;
      expect(b).toBeGreaterThanOrEqual(prev);
      expect(b).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThanOrEqual(LIGHT_BLEND_FULL);
      prev = b;
    }
    expect(lightPhaseAt(1, HALF_CYCLE_TICKS).blend).toBe(0);
    expect(lightPhaseAt(1, HALF_CYCLE_TICKS + LIGHT_CROSSFADE_TICKS).blend).toBe(LIGHT_BLEND_FULL);
  });
  it('is deterministic and clamps bad ticks to the opening', () => {
    expect(lightPhaseAt(3, 4321)).toEqual(lightPhaseAt(3, 4321));
    expect(lightPhaseAt(3, -5)).toEqual(lightPhaseAt(3, 0));
  });
});

describe('darkness and tint', () => {
  it('goes dark through the night crossfade, light through the day one', () => {
    expect(darkness(lightPhaseAt(1, 0), false)).toBe(0);
    expect(darkness(lightPhaseAt(1, HALF_CYCLE_TICKS), false)).toBe(0);
    expect(darkness(lightPhaseAt(1, HALF_CYCLE_TICKS + LIGHT_CROSSFADE_TICKS / 2), false)).toBe(LIGHT_BLEND_FULL / 2);
    expect(darkness(lightPhaseAt(1, 2 * HALF_CYCLE_TICKS), false)).toBe(LIGHT_BLEND_FULL);
  });
  it('reduced motion shows the settled phase with no easing', () => {
    expect(darkness(lightPhaseAt(1, HALF_CYCLE_TICKS + 10), true)).toBe(LIGHT_BLEND_FULL);
    expect(darkness(lightPhaseAt(1, 2 * HALF_CYCLE_TICKS + 10), true)).toBe(0);
  });
  it('mixes tint between day and night', () => {
    expect(lightTint(0).alpha).toBeCloseTo(0.05);
    expect(lightTint(LIGHT_BLEND_FULL).alpha).toBeCloseTo(0.32);
    expect(lightTint(LIGHT_BLEND_FULL).color).toBe(0x0c1440);
  });
});

describe('phaseTint (seeded day phase)', () => {
  /** The sky tint of the phase the sim is in. */
  const simTint = (seed: number, tick: number): SkyTint => PHASE_TINTS[LUMINANCE_PHASES[luminancePhaseIndexAt(tick, seed)] ?? 'dawn'];

  it('is that of the phase the sim is in, for several seeds, at and around a phase change', () => {
    const opening = new Set<number>();
    for (const seed of [0, 1, 7, 99, 0xfedcba98]) {
      opening.add(phaseTint(seed, 0, false).color);
      for (const tick of [0, 749, 750, 1500]) expect(phaseTint(seed, tick, true), `seed ${String(seed)} tick ${String(tick)}`).toEqual(simTint(seed, tick));
      for (const tick of [0, 749, 750 + LIGHT_CROSSFADE_TICKS]) expect(phaseTint(seed, tick, false)).toEqual(simTint(seed, tick));
    }
    expect(opening.size).toBeGreaterThan(2);
  });

  it('eases colour and strength from the phase before into the new one', () => {
    for (const seed of [0, 1, 7]) {
      const from = simTint(seed, 749);
      const to = simTint(seed, 750);
      expect(from).not.toEqual(to);
      expect(phaseTint(seed, 750, false)).toEqual(from);
      const mid = phaseTint(seed, 750 + LIGHT_CROSSFADE_TICKS / 2, false);
      expect(mid.alpha).toBeCloseTo((from.alpha + to.alpha) / 2, 10);
      for (const shift of [16, 8, 0]) {
        expect((mid.color >> shift) & 255).toBe(Math.floor((((from.color >> shift) & 255) + ((to.color >> shift) & 255)) / 2));
      }
      expect(phaseTint(seed, 750 + LIGHT_CROSSFADE_TICKS, false)).toEqual(to);
    }
  });
});

/**
 * Legibility of the eight tints over the floor the player sees. The floors are the mean open-floor colour of the air, fire and
 * water arenas, measured from 1280x720 screenshots; colour differences are CIELAB (CIE76), where about 2 is barely visible.
 */
describe('the eight phase tints over real arena floors', () => {
  const FLOORS = { air: 0x404a70, fire: 0x4d2e25, water: 0x49728f } as const;
  const lin = (c: number): number => (c / 255 <= 0.04045 ? c / 255 / 12.92 : Math.pow((c / 255 + 0.055) / 1.055, 2.4));
  const lab = (floor: number, tint: SkyTint): [number, number, number] => {
    const [r = 0, g = 0, b = 0] = [16, 8, 0].map((s) => lin(((floor >> s) & 255) * (1 - tint.alpha) + ((tint.color >> s) & 255) * tint.alpha));
    const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const phases: readonly LuminancePhase[] = LUMINANCE_PHASES;

  it.each(Object.entries(FLOORS))('every phase looks different from every other on the %s floor', (_arena, floor) => {
    const close: string[] = [];
    phases.forEach((a, i) => {
      for (const b of phases.slice(i + 1)) {
        const p = lab(floor, PHASE_TINTS[a]);
        const q = lab(floor, PHASE_TINTS[b]);
        const dE = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        if (dE < 6) close.push(`${a}/${b} ${dE.toFixed(1)}`);
      }
    });
    expect(close).toEqual([]);
  });

  it.each(Object.entries(FLOORS))('midnight is the darkest and no phase washes out the %s floor', (_arena, floor) => {
    const bare = lab(floor, { color: 0, alpha: 0 })[0];
    const light = phases.map((p) => lab(floor, PHASE_TINTS[p])[0]);
    expect(Math.min(...light)).toBe(lab(floor, PHASE_TINTS.midnight)[0]);
    expect(Math.max(...light) - bare).toBeLessThan(8);
    for (const p of phases) expect(PHASE_TINTS[p].alpha, p).toBeLessThanOrEqual(lightTint(LIGHT_BLEND_FULL).alpha);
  });
});
