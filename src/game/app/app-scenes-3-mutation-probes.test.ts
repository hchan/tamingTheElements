import { describe, expect, it } from 'vitest';
import { ARCADE_RACES, STAGE_CHOICES } from './arcade-pick';
import { boardSplitFlash } from './board-split-flash';
import { dailyPick } from './daily-pick';
import { ComboTracker } from './training-combo';
import { cardAvoidRect } from './tutorial-avoid';

/** Cases added after hand mutations of these helpers stayed green (ideas/done/mutation-probe-app-scenes-3-1216.md). */
const year = Array.from({ length: 336 }, (_, i) => `2026-${String(Math.floor(i / 28) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`);

describe('daily-pick probes', () => {
  it('over a year every stage is drawn', () => {
    expect(new Set(year.map((d) => dailyPick(d).stage))).toEqual(new Set(STAGE_CHOICES));
  });
  it('the foe takes every offset from the hero, including the one just behind', () => {
    const offsets = new Set(year.map((d) => {
      const p = dailyPick(d);
      return (ARCADE_RACES.indexOf(p.enemy) - ARCADE_RACES.indexOf(p.player) + ARCADE_RACES.length) % ARCADE_RACES.length;
    }));
    expect(offsets.has(ARCADE_RACES.length - 1)).toBe(true);
    expect(offsets.has(0)).toBe(false);
  });
});

describe('training-combo probes', () => {
  it('a same-hits combo whose damage changed is re-reported', () => {
    const t = new ComboTracker();
    t.update(2, 9);
    expect(t.update(2, 12)).toEqual({ hits: 2, damage: 12 });
  });
});

describe('board-split-flash probes', () => {
  it('the gap between the halves is exactly the 4 px gap', () => {
    const [a, d] = boardSplitFlash(0, 800, 600, 'fire', false)?.rects ?? [];
    expect((d?.x ?? 0) - ((a?.x ?? 0) + (a?.w ?? 0))).toBe(4);
    expect(a?.w).toBe(398);
  });
});

describe('tutorial-avoid probes', () => {
  const card = { left: 10, top: 40, width: 100, height: 20 };
  it('a canvas with no width or no height gives no rect', () => {
    expect(cardAvoidRect(card, { left: 0, top: 0, width: 0, height: 360 })).toBeUndefined();
    expect(cardAvoidRect(card, { left: 0, top: 0, width: 640, height: 0 })).toBeUndefined();
  });
  it('the card top is measured from the canvas top', () => {
    expect(cardAvoidRect({ left: 0, top: 100, width: 64, height: 36 }, { left: 0, top: 60, width: 640, height: 360 })?.y).toBe(80);
  });
});
