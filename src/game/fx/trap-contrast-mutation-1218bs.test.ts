import { describe, expect, it } from 'vitest';
import { TrapKind } from '@core/index';
import { TRAP_CONTRAST_DEFAULT, TRAP_CONTRAST_EARTH, trapContrast } from './trap-contrast';

describe('trap-contrast exact (mutation audit 1218bs)', () => {
  it('default values', () => {
    expect(TRAP_CONTRAST_DEFAULT).toEqual({ stainAlpha: 0.55, outlineWidth: 2, outlineAlpha: 0.5, outlineColor: 0x0a0604, shadowAlpha: 0.34 });
  });
  it('earth values', () => {
    expect(TRAP_CONTRAST_EARTH).toEqual({ stainAlpha: 0.82, outlineWidth: 3.5, outlineAlpha: 0.9, outlineColor: 0x0a0604, shadowAlpha: 0.55 });
  });
  it('only spike gets the earth contrast', () => {
    expect(trapContrast(TrapKind.spike)).toBe(TRAP_CONTRAST_EARTH);
    for (const k of Object.values(TrapKind)) if (typeof k === 'number' && k !== TrapKind.spike) expect(trapContrast(k)).toBe(TRAP_CONTRAST_DEFAULT);
  });
});
