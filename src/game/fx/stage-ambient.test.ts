import { describe, expect, it } from 'vitest';
import type { Element } from '@core/index';
import { AMBIENT_LAYERS, STAGE_AMBIENT_CAP, STAGE_AMBIENT_DEPTH, STAGE_AMBIENT_MAX_ALPHA, ambientBudget, ambientLayers, ambientSteadyCount } from './stage-ambient';

const ELEMENTS: readonly Element[] = ['fire', 'water', 'earth', 'air', 'void'];

describe('stage ambient layers', () => {
  it('every stage element has at least one layer', () => {
    for (const e of ELEMENTS) expect(ambientLayers(e, false).length).toBeGreaterThan(0);
  });

  it('reduced motion (or no element) runs nothing', () => {
    for (const e of ELEMENTS) expect(ambientLayers(e, true)).toEqual([]);
    expect(ambientLayers(undefined, false)).toEqual([]);
  });

  it('stays cheap and subtle: capped particle count, low alpha, behind the fighters', () => {
    for (const e of ELEMENTS) {
      expect(ambientBudget(e)).toBeLessThanOrEqual(STAGE_AMBIENT_CAP);
      for (const l of AMBIENT_LAYERS[e]) expect(l.alpha).toBeLessThanOrEqual(STAGE_AMBIENT_MAX_ALPHA);
    }
    expect(STAGE_AMBIENT_DEPTH).toBeLessThan(0);
  });
});

describe('ambientSteadyCount and ambientBudget', () => {
  const base = AMBIENT_LAYERS.fire.slice(0, 1)[0] as (typeof AMBIENT_LAYERS.fire)[number];

  it('is ceil(quantity * max lifespan / frequency)', () => {
    expect(ambientSteadyCount({ ...base, quantity: 1, lifespan: { min: 1, max: 1000 }, frequency: 400 })).toBe(3);
    expect(ambientSteadyCount({ ...base, quantity: 2, lifespan: { min: 1, max: 1000 }, frequency: 500 })).toBe(4);
  });

  it('the budget of an element is the sum over its layers', () => {
    for (const e of ELEMENTS) {
      const sum = AMBIENT_LAYERS[e].map(ambientSteadyCount).reduce((a, b) => a + b, 0);
      expect(ambientBudget(e)).toBe(sum);
    }
  });
});
