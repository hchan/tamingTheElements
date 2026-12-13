import { describe, expect, it } from 'vitest';
import { GEM_DOUBLE_PM, GEM_SKIN_PM, GEM_TAILWIND_PM } from '../../src/core/data/gems';
import { DOUBLE_PM, SKIN_PM, TAILWIND_PM } from '../../src/game/app/gem-powerups';

describe('gem view constants that the blurbs state', () => {
  it('match src/core/data/gems', () => {
    expect(DOUBLE_PM).toBe(GEM_DOUBLE_PM);
    expect(SKIN_PM).toBe(GEM_SKIN_PM);
    expect(TAILWIND_PM).toBe(GEM_TAILWIND_PM);
  });
});
