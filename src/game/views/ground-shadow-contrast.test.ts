import { describe, expect, it } from 'vitest';
import { GROUND_SHADOW_MAX_ALPHA, groundShadowAlpha, groundShadowWidth } from './character-view-parts';

describe('ground shadow per floor element', () => {
  it('water and air get a darker, wider shadow', () => {
    expect(groundShadowAlpha(0.55, 'water')).toBeCloseTo(0.715);
    expect(groundShadowAlpha(0.55, 'air')).toBeCloseTo(0.825);
    expect(groundShadowWidth('water')).toBe(1.15);
    expect(groundShadowWidth('air')).toBe(1.2);
  });
  it('fire, earth, void and no floor stay unchanged', () => {
    for (const f of ['fire', 'earth', 'void', undefined]) {
      expect(groundShadowAlpha(0.55, f)).toBe(0.55);
      expect(groundShadowWidth(f)).toBe(1);
    }
  });
  it('the boost is clamped', () => {
    expect(groundShadowAlpha(0.95, 'air')).toBe(GROUND_SHADOW_MAX_ALPHA);
  });
});
