import { describe, expect, it } from 'vitest';
import { LUMINANCE_FAVOURS, LUMINANCE_PHASES, LUMINANCE_PHASE_TICKS, luminancePhaseIndexAt } from '@core/index';
import { luminanceChipAt } from './luminance-chip';

/** The first match seed whose day starts at phase `phase` (by the sim's own function). */
function seedStartingAt(phase: number): number {
  for (let seed = 0; seed < 1000; seed++) if (luminancePhaseIndexAt(0, seed) === phase) return seed;
  throw new Error(`no seed starts at phase ${String(phase)}`);
}
const DAWN_SEED = seedStartingAt(0);

describe('luminanceChipAt', () => {
  it('shows by default, and is hidden when turned off', () => {
    expect(luminanceChipAt(0, DAWN_SEED)).toEqual({ visible: true, label: 'Dawn: Air favoured', favours: 'air' });
    expect(luminanceChipAt(0, DAWN_SEED, false)).toEqual({ visible: false, label: '', favours: null });
  });
  it('shows the phase and favoured element when enabled', () => {
    expect(luminanceChipAt(0, DAWN_SEED, true)).toEqual({ visible: true, label: 'Dawn: Air favoured', favours: 'air' });
    const noon = luminanceChipAt(LUMINANCE_PHASE_TICKS * 2, DAWN_SEED, true);
    expect(noon).toEqual({ visible: true, label: 'Noon: Fire favoured', favours: 'fire' });
    expect(luminanceChipAt(LUMINANCE_PHASE_TICKS * 6, DAWN_SEED, true).favours).toBe('water');
    expect(luminanceChipAt(0, seedStartingAt(2), true).label).toBe('Noon: Fire favoured');
  });
  it('shows the phase the sim is in, whatever the seed, at and around a phase change', () => {
    const starts = new Set<number>();
    for (const seed of [DAWN_SEED, 1, 7, 99, 0xfedcba98]) {
      starts.add(luminancePhaseIndexAt(0, seed));
      for (const tick of [0, 749, 750, 1500]) {
        const phase = LUMINANCE_PHASES[luminancePhaseIndexAt(tick, seed)] ?? 'dawn';
        const chip = luminanceChipAt(tick, seed, true);
        expect(chip.favours, `seed ${String(seed)} tick ${String(tick)}`).toBe(LUMINANCE_FAVOURS[phase]);
        expect(chip.label.toLowerCase().replace(' ', '').startsWith(phase.toLowerCase())).toBe(true);
      }
    }
    expect(starts.size).toBeGreaterThan(2);
  });
  it('never uses banned words', () => {
    for (let i = 0; i < LUMINANCE_PHASES.length; i++) {
      expect(luminanceChipAt(i * LUMINANCE_PHASE_TICKS, DAWN_SEED, true).label).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});
