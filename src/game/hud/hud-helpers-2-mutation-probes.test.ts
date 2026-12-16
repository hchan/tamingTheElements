import { describe, expect, it } from 'vitest';
import { BANNER_CLEAR_ALPHA, easeClear, fighterUnder } from './banner-clear';
import { BAR_Y, LOGICAL_HEIGHT, slotSide, type ActionSlot } from './action-bar';
import { GROUP_GAP, HEADER_H, groupOf, groupSlots } from './bar-groups';
import { grabTip } from './grab-tip';
import { HINT_CSS, HINT_STYLE } from './hint-style';

// Hand-mutation probes (mutation-probe-hud-helpers-1216): each case went red with one hand-flipped constant or condition
// that the sibling test left green.
const B = { x: 0, y: 0, w: 100, h: 100 };

describe('grab-tip mutation probes', () => {
  it('rounds the throw distance to nearest, not down', () => {
    expect(grabTip({ grab: true, grabThrowPx: 100.6 })).toBe('Grab: beats Guard, throws the foe 101 px');
  });
});

describe('banner-clear mutation probes', () => {
  it('overlap slack is exactly 12 px on every edge (strict compare)', () => {
    // bottom edge of fighter: y + h - 12 > 0
    expect(fighterUnder(B, [{ x: 10, y: -100, w: 50, h: 112 }])).toBe(false);
    expect(fighterUnder(B, [{ x: 10, y: -100, w: 50, h: 113 }])).toBe(true);
    // top edge: y + 12 < 100
    expect(fighterUnder(B, [{ x: 10, y: 88, w: 50, h: 50 }])).toBe(false);
    expect(fighterUnder(B, [{ x: 10, y: 87, w: 50, h: 50 }])).toBe(true);
    // right edge: x + w - 12 > 0
    expect(fighterUnder(B, [{ x: -50, y: 10, w: 62, h: 50 }])).toBe(false);
    expect(fighterUnder(B, [{ x: -50, y: 10, w: 63, h: 50 }])).toBe(true);
    // left edge: x + 12 < 100
    expect(fighterUnder(B, [{ x: 88, y: 10, w: 50, h: 50 }])).toBe(false);
    expect(fighterUnder(B, [{ x: 87, y: 10, w: 50, h: 50 }])).toBe(true);
  });
  it('eases a quarter of the way per step and snaps only within 0.01', () => {
    expect(easeClear(1, true)).toBeCloseTo(1 + (BANNER_CLEAR_ALPHA - 1) * 0.25, 10);
    expect(easeClear(0.32, true)).toBeCloseTo(0.315, 10);
    expect(easeClear(0.31, true)).toBe(BANNER_CLEAR_ALPHA);
  });
});

describe('hint-style mutation probes', () => {
  it('has a 3 px outline and the exact DOM plate padding and colour', () => {
    expect(HINT_STYLE.strokeThickness).toBe(3);
    expect(HINT_CSS).toContain('background:#0b0a09;padding:3px 8px;border-radius:2px');
  });
});

describe('bar-groups mutation probes', () => {
  const mk = (kind: ActionSlot['kind'], n: number): ActionSlot => ({ kind, cmd: n, label: String(n), x: 0, y: 0, size: 1 }) as unknown as ActionSlot;
  it('groups weather as common and trap as hero', () => {
    expect(groupOf('weather')).toBe('common');
    expect(groupOf('trap')).toBe('hero');
    expect(groupOf('guard')).toBe('common');
  });
  it('lays out gap, header strip, rows and top exactly', () => {
    const size = slotSide();
    const g = groupSlots([mk('ability', 1), mk('ability', 2), mk('guard', 3)]);
    const y0 = Math.min(BAR_Y + 1, LOGICAL_HEIGHT - size - 1);
    expect(g.slots.map((s) => [s.x, s.y])).toEqual([[1, y0], [1 + size, y0], [1 + 2 * size + GROUP_GAP, y0]]);
    expect(g.headers.map((h) => [h.x, h.y, h.w])).toEqual([
      [1, y0 - HEADER_H, 2 * size],
      [1 + 2 * size + GROUP_GAP, y0 - HEADER_H, size],
    ]);
    expect(g.top).toBe(Math.min(BAR_Y, y0 - HEADER_H) - 2);
  });
  it('wraps to a row above once a box would pass the right edge', () => {
    const size = slotSide();
    const many = Array.from({ length: Math.floor(1280 / size) + 1 }, (_, i) => mk('ability', i));
    const g = groupSlots(many);
    const ys = new Set(g.slots.map((s) => s.y));
    expect(ys.size).toBe(2);
    expect(g.slots.every((s) => s.x + size <= 1280)).toBe(true);
    expect(g.headers.reduce((n, h) => n + h.w, 0)).toBe(many.length * size);
  });
});
