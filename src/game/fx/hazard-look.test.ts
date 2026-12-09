import { describe, expect, it } from 'vitest';
import * as look from './hazard-look';
import * as view from './hazard-view';

describe('air gale warning look (air echo contrast)', () => {
  it('firmer fill and a visible outline stroke, halved gust streaks', () => {
    expect(look.GALE_WARN.fillAlpha).toBeCloseTo(0.4); // was 0.3
    expect(look.GALE_WARN.edgeAlpha).toBeGreaterThanOrEqual(0.6); // was 0.3, a near-invisible 2 px rail
    expect(look.GALE_WARN.edgeWidth).toBeGreaterThanOrEqual(3); // was 2
    expect(look.GALE_WARN.chevronAlpha).toBeCloseTo(0.16); // was 0.32
  });
});

describe('hazard-view re-exports hazard-look', () => {
  it('every runtime export of hazard-look is the same binding on hazard-view', () => {
    const names = Object.keys(look);
    expect(names.length).toBeGreaterThan(15);
    for (const n of names) expect((view as Record<string, unknown>)[n], n).toBe((look as Record<string, unknown>)[n]);
  });
});

describe('hazardLabel with non-finite warnLeft', () => {
  it('returns the bare word, never NaNs or Infinitys', () => {
    expect(look.hazardLabel(1, Number.NaN)).toBe('LAVA');
    expect(look.hazardLabel(1, Number.POSITIVE_INFINITY)).toBe('LAVA');
    expect(look.hazardLabel(3, Number.NEGATIVE_INFINITY)).toBe('ROCKFALL');
    expect(look.hazardLabel(1, 150)).toBe('LAVA 3s');
  });
});
