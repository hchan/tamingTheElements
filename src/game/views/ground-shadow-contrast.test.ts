import { describe, expect, it } from 'vitest';
import * as characterViewParts from './character-view-parts';
import { groundShadowAlpha, groundShadowWidth } from './character-view-parts';
import { SHADOW_ALPHA_CAP } from './pose-depth';

describe('ground shadow per floor element', () => {
  it('water and air get a darker, wider shadow', () => {
    expect(groundShadowAlpha(0.4, 'water')).toBeCloseTo(0.52);
    expect(groundShadowAlpha(0.4, 'air')).toBeCloseTo(0.6);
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
    expect(groundShadowAlpha(0.95, 'air')).toBeLessThanOrEqual(SHADOW_ALPHA_CAP);
    expect(groundShadowAlpha(0.95, 'air')).toBe(SHADOW_ALPHA_CAP);
  });
  it('shares one cap with the per-pose clamp (no second constant)', () => {
    expect(SHADOW_ALPHA_CAP).toBe(0.7);
    expect(characterViewParts).not.toHaveProperty('GROUND_SHADOW_MAX_ALPHA');
  });
});
