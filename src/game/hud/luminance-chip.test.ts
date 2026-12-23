import { describe, expect, it } from 'vitest';
import { LUMINANCE_PHASES, LUMINANCE_PHASE_TICKS } from '@core/index';
import { luminanceChipAt } from './luminance-chip';

describe('luminanceChipAt', () => {
  it('is hidden while the flag is off (default)', () => {
    expect(luminanceChipAt(0)).toEqual({ visible: false, label: '', favours: null });
    expect(luminanceChipAt(0, false).visible).toBe(false);
  });
  it('shows the phase and favoured element when enabled', () => {
    expect(luminanceChipAt(0, true)).toEqual({ visible: true, label: 'Dawn: Air favoured', favours: 'air' });
    const noon = luminanceChipAt(LUMINANCE_PHASE_TICKS * 2, true);
    expect(noon).toEqual({ visible: true, label: 'Noon: Fire favoured', favours: 'fire' });
    expect(luminanceChipAt(LUMINANCE_PHASE_TICKS * 6, true).favours).toBe('water');
  });
  it('never uses banned words', () => {
    for (let i = 0; i < LUMINANCE_PHASES.length; i++) {
      expect(luminanceChipAt(i * LUMINANCE_PHASE_TICKS, true).label).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
  });
});
