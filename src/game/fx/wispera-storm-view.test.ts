import { describe, expect, it } from 'vitest';
import { stormPlan } from './wispera-storm-view';

describe('wispera storm plan', () => {
  it('is null while the flag is off (default) and for other heroes', () => {
    expect(stormPlan('wispera', 10, 10, 50, 0, false)).toBeNull();
    expect(stormPlan('fiara', 10, 10, 50, 0, false, true)).toBeNull();
  });

  it('flashes on the strike tick and fades between strikes', () => {
    const hit = stormPlan('wispera', 10, 10, 50, 0, false, true);
    const quiet = stormPlan('wispera', 10, 10, 50, 10, false, true);
    expect(hit?.flash).toBe(1);
    expect(quiet?.flash).toBe(0);
    expect((hit?.darkAlpha ?? 0) > (quiet?.darkAlpha ?? 1)).toBe(true);
    expect(hit?.bolts).not.toEqual(stormPlan('wispera', 10, 10, 50, 24, false, true)?.bolts);
  });

  it('reduced motion is exactly static across ticks', () => {
    expect(stormPlan('wispera', 10, 10, 50, 0, true, true)).toEqual(stormPlan('wispera', 10, 10, 50, 77, true, true));
  });
});
