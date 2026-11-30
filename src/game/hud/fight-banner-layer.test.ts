import { describe, expect, it } from 'vitest';
import { SUPER_TOP_DEPTH } from '../fx/super-view';
import { HUD_DEPTH } from '../fx/terrain-view-consts';
import { bannerDraws, fightYields } from './banner-lanes';
import { DEPTH as BANNER_DEPTH } from './round-view';

/** ideas/brainstorm/fight-text-under-super-layer.md: the FIGHT! callout cannot be covered by the super effect. */
describe('FIGHT! banner vs the super cut-in', () => {
  it('draws on the HUD scene, above everything the cut-in draws on the arena scene', () => {
    expect(BANNER_DEPTH).toBe(HUD_DEPTH);
    expect(BANNER_DEPTH).toBeGreaterThan(SUPER_TOP_DEPTH);
  });
  it('is not drawn at all while a cut-in is up, and the dropped FIGHT! never returns', () => {
    expect(bannerDraws(true, false, false)).toBe(false);
    expect(fightYields('FIGHT!', 91, 91)).toBe(true);
  });
});
