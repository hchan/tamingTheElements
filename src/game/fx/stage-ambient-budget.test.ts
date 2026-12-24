import { describe, expect, it } from 'vitest';
import type { Element } from '@core/index';
import { AMBIENT_LAYERS, ambientBudget, ambientLayers } from './stage-ambient';

// Moved from tests/e2e/stage-ambient.spec.ts (e2e-trophy-move-weather-overlap-1223): each of the four stage elements shows more than
// 3 ambient particles in steady state, has at least one emitter, and stays within the cap of 48; reduced motion runs none.
const FOUR: readonly Element[] = ['fire', 'water', 'earth', 'air'];
const E2E_CAP = 48;

describe('stage ambient steady state (stage-ambient.spec)', () => {
  it('fire, water, earth and air each settle on more than 3 and at most 48 particles', () => {
    for (const e of FOUR) {
      expect(ambientBudget(e), e).toBeGreaterThan(3);
      expect(ambientBudget(e), e).toBeLessThanOrEqual(E2E_CAP);
    }
  });
  it('each runs at least one emitter, and none under reduced motion', () => {
    for (const e of FOUR) {
      expect(ambientLayers(e, false).length, e).toBe(AMBIENT_LAYERS[e].length);
      expect(ambientLayers(e, false).length, e).toBeGreaterThan(0);
      expect(ambientLayers(e, true), e).toEqual([]);
    }
  });
});
