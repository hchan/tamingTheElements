import { describe, expect, it } from 'vitest';
import { TERRAIN_CAP_PM } from '../sim/arcade-numbers';
import { ELEMENTS } from './elements';
import {
  LUMINANCE_CYCLE_TICKS,
  LUMINANCE_FAVOURED_PM,
  LUMINANCE_NEUTRAL_PM,
  LUMINANCE_PHASES,
  LUMINANCE_PHASE_TICKS,
  luminancePhaseAt,
  luminancePm,
} from './arcade-luminance';

describe('luminance LUT', () => {
  it('has 8 phases, the first at tick 0 and each lasting LUMINANCE_PHASE_TICKS', () => {
    expect(LUMINANCE_PHASES).toHaveLength(8);
    expect(luminancePhaseAt(0)).toBe('dawn');
    expect(luminancePhaseAt(LUMINANCE_PHASE_TICKS - 1)).toBe('dawn');
    expect(luminancePhaseAt(LUMINANCE_PHASE_TICKS)).toBe('morning');
    expect(luminancePhaseAt(LUMINANCE_CYCLE_TICKS - 1)).toBe('smallHours');
  });

  it('wraps the cycle, including negative ticks', () => {
    expect(luminancePhaseAt(LUMINANCE_CYCLE_TICKS)).toBe('dawn');
    expect(luminancePhaseAt(LUMINANCE_CYCLE_TICKS * 3 + LUMINANCE_PHASE_TICKS * 2)).toBe('noon');
    expect(luminancePhaseAt(-1)).toBe('smallHours');
  });

  it('favours exactly one element per phase', () => {
    for (const p of LUMINANCE_PHASES) {
      const favoured = ELEMENTS.filter((e) => luminancePm(p, e) === LUMINANCE_FAVOURED_PM);
      expect(favoured, p).toHaveLength(1);
      expect(ELEMENTS.filter((e) => luminancePm(p, e) > LUMINANCE_NEUTRAL_PM)).toEqual(favoured);
    }
    expect(luminancePm('noon', 'fire')).toBe(1100);
    expect(luminancePm('noon', 'water')).toBe(950);
    expect(luminancePm('noon', 'void')).toBe(1000);
  });

  it('keeps every value an integer within the capDamage cap', () => {
    for (const p of LUMINANCE_PHASES) {
      for (const e of ELEMENTS) {
        const pm = luminancePm(p, e);
        expect(Number.isInteger(pm), `${p} ${e}`).toBe(true);
        expect(pm).toBeGreaterThan(0);
        expect(pm).toBeLessThanOrEqual(TERRAIN_CAP_PM);
      }
    }
  });
});
