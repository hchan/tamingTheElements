import { describe, expect, it } from 'vitest';
import { COMBAT_LOOKS, isMutedLight, type CombatTone } from './combat-text';

describe('combat text look', () => {
  it('every tone is a pale muted fill with a thin outline (no flat white or saturated yellow)', () => {
    for (const [tone, l] of Object.entries(COMBAT_LOOKS) as [CombatTone, (typeof COMBAT_LOOKS)[CombatTone]][]) {
      expect(isMutedLight(l.color) || tone === 'scaled', tone).toBe(true);
      expect(l.outline, tone).toBeLessThanOrEqual(4);
    }
  });
  it('pins the glow blur per tone', () => {
    expect(Object.fromEntries(Object.entries(COMBAT_LOOKS).map(([t, l]) => [t, l.glowBlur]))).toEqual({ number: 8, scaled: 5, counter: 10, combo: 10, call: 12, ko: 14 });
  });
  it('rejects the old flat colours', () => {
    expect(isMutedLight('#ffffff')).toBe(false);
    expect(isMutedLight('#ffd23f')).toBe(false);
    expect(isMutedLight('#ffe066')).toBe(false);
  });
});
