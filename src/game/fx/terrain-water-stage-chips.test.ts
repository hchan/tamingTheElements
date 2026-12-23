import { describe, expect, it } from 'vitest';
import { BUFF_WORDS, PATCH_WORDS } from './terrain-fx';
import { CHIP_DEPTH, LABEL_DEPTH } from './terrain-view';
import { mount } from './terrain-view-testkit';

// Moved from tests/e2e/terrain-chips-water.spec.ts (e2e-trophy-move-weather-overlap-1223): the water stage's chip words and depths,
// with three patches (the e2e expects at least three labels). Placement, fade, walls and heads are in terrain-view-chips*.test.ts.
const THREE = [100, 300, 80, 80, 500, 320, 120, 100, 900, 300, 80, 80];

describe('water stage chips (terrain-chips-water.spec)', () => {
  it('every patch of the water stage reads WATER +HP, drawn under the fighters', () => {
    const m = mount({ stage: 2, patches: THREE, count: 3 });
    m.feed(100);
    for (let i = 0; i < 5; i++) m.frame(16);
    const s = m.state();
    expect(s.stage).toBe(2);
    expect(s.labels.length).toBeGreaterThanOrEqual(3);
    expect(s.labels.every((l) => /WATER|HP|HEAL/i.test(l))).toBe(true);
    expect(s.labels).toEqual(['WATER +HP', 'WATER +HP', 'WATER +HP']);
    expect(s.chipDepth).toBeLessThan(-0.6);
    expect(s.labelDepth).toBeLessThan(-0.6);
    expect([s.chipDepth, s.labelDepth]).toEqual([CHIP_DEPTH, LABEL_DEPTH]);
  });
  it('only one chip is drawn at a time, and a far chip reads at full alpha (>= 0.9)', () => {
    const m = mount({ stage: 2, patches: THREE, count: 3, x: 20, y: 600 });
    m.feed(100);
    for (let i = 0; i < 400; i++) m.frame(16);
    const shown = m.state().chips.filter((c) => c.alpha > 0);
    expect(shown.length).toBe(1);
    expect(shown[0]?.alpha ?? 0).toBeGreaterThanOrEqual(0.9);
  });
  it('the water words are the wire strings the e2e matched', () => {
    expect(PATCH_WORDS[1]).toBe('WATER +HP');
    expect(BUFF_WORDS[1]).toBe('HEAL');
  });
});
