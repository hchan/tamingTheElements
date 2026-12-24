import { describe, expect, it } from 'vitest';
import type { RenderView } from '@core/index';
import { sideOffset } from './bars';
import { CC_STARTED_KIND, CC_BUCKETS, CcDrTracker, type CcDrState } from './cc-dr-tracker';
import { CHIP_W, collectStatusChips } from './status-icons';

// Moved from tests/e2e/cc-dr-chip-shot.spec.ts (e2e-trophy-move-shots-ghost-ccdr-1223): the first daze leaves one DAZE HALF chip, the second one
// DAZE IMMUNE, both on the victim's side and inside the 1280 px HUD; a new round clears them (arena-feeds.test.ts "feedCcDr" resets the tracker).
const DAZE = 1;
const view = (tick: number): RenderView => ({ tick, forEachStatus: () => undefined, actionBar: () => undefined, arcade: () => undefined }) as unknown as RenderView;
const states = (t: CcDrTracker, id: number, tick: number): CcDrState[] => Array.from({ length: CC_BUCKETS }, (_, b) => t.state(id, b, tick));
const victimChips = (t: CcDrTracker, team: number, tick: number) => collectStatusChips(view(tick), team, 5, 'air', sideOffset(team), false, undefined, 0, states(t, 5, tick));

describe('DR chips on the victim (cc-dr-chip-shot)', () => {
  it('the first daze shows DAZE HALF, the second DAZE IMMUNE (one chip per bucket, replacing the first)', () => {
    const t = new CcDrTracker();
    t.onEvent({ kind: CC_STARTED_KIND, tick: 100, id: 5, cc: DAZE, ticks: 50, level: 0 });
    expect(victimChips(t, 1, 102).map((c) => c.text.replace(/^\S+ | \d+s$/g, ''))).toEqual(['DAZE HALF']);
    // The daze wears off but the ward holds, so the chip stays through the gap before the second cast.
    expect(victimChips(t, 1, 180).map((c) => c.text.replace(/^\S+ | \d+s$/g, ''))).toEqual(['DAZE HALF']);
    t.onEvent({ kind: CC_STARTED_KIND, tick: 200, id: 5, cc: DAZE, ticks: 25, level: 1 });
    expect(victimChips(t, 1, 202).map((c) => c.text.replace(/^\S+ | \d+s$/g, ''))).toEqual(['DAZE IMMUNE']);
  });

  it('the chip sits inside the 1280 px HUD for both sides, is a fixed width and carries the seconds left', () => {
    const t = new CcDrTracker();
    t.onEvent({ kind: CC_STARTED_KIND, tick: 0, id: 5, cc: DAZE, ticks: 50, level: 1 });
    for (const team of [0, 1]) {
      const [chip, ...rest] = victimChips(t, team, 2);
      expect(rest).toEqual([]);
      expect(chip?.x).toBeGreaterThanOrEqual(0);
      expect((chip?.x ?? 0) + (chip?.w ?? 0)).toBeLessThanOrEqual(1280);
      expect(chip?.w).toBe(CHIP_W);
      expect(chip?.text).toMatch(/DAZE IMMUNE \d+s$/);
    }
  });

  it('a victim with no ward, or another hero, shows nothing; a reset (new round) clears the chips', () => {
    const t = new CcDrTracker();
    t.onEvent({ kind: CC_STARTED_KIND, tick: 0, id: 5, cc: DAZE, ticks: 50, level: 0 });
    expect(collectStatusChips(view(2), 0, 9, 'air', 0, false, undefined, 0, states(t, 9, 2))).toEqual([]);
    expect(victimChips(t, 1, 2)).toHaveLength(1);
    t.reset();
    expect(victimChips(t, 1, 2)).toEqual([]);
  });
});
