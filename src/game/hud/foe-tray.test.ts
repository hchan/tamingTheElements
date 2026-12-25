import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import type { RenderActionBar } from '@core/index';
import { LOCAL_SIDE_KEY, LOCAL_TWO_KEY } from '../platform/local-side';
import { FOE_COOLING_COLOR, FOE_LABEL_ALPHA, FOE_LABEL_COLOR, FOE_OK_COLOR, FOE_TRAY_ALPHA, FoeTray, foeChipText, foeChips, foeSegments } from './foe-tray';
import { slimBar } from './slim-hud';

interface FakeText { text: string; x: number; originX: number; readonly width: number }
const made: FakeText[] = [];
vi.mock('./hud-ctx', () => ({
  hudText: () => {
    const t = {
      text: '', x: -1, originX: -1,
      get width() { return t.text.length * 6; },
      setOrigin: (x: number) => { t.originX = x; return t; },
      setText: (s: string) => { t.text = s; return t; },
      setColor: () => t,
      setAlpha: () => t,
      setVisible: () => t,
      setPosition: (x: number) => { t.x = x; return t; },
    };
    made.push(t);
    return t;
  },
}));

/** Draws the tray in a Hud scene whose match has `side` as the local side; each text with its left and right edge, in creation order. */
function drawn(side: 0 | 1, localTwo = false): { text: string; left: number; right: number }[] {
  made.length = 0;
  const scene = { registry: new Map<string, unknown>([[LOCAL_SIDE_KEY, side], [LOCAL_TWO_KEY, localTwo]]) } as unknown as Phaser.Scene;
  new FoeTray(scene).draw([{ name: 'Lance', left: 100 }, { name: 'Dash', left: 0 }], false);
  return made.map((t) => ({ text: t.text, left: t.x - t.originX * t.width, right: t.x + (1 - t.originX) * t.width }));
}

const bar = (tick: number, ready: number): RenderActionBar =>
  ({ tick, abilities: [{ sprite: 'fireball', readyTick: ready, cooldownTicks: 100 }], capture: undefined, swaps: [], swapReadyTick: 0, swapCooldownTicks: 0, trap: undefined, elemental: undefined });
const ar = (id: number, dash: number) => ({ active: () => id, dashIn: () => dash });

describe('foe cooldown tray', () => {
  it('reads ready and seconds left from the foe bar and Dash', () => {
    const chips = foeChips(bar(100, 220), ar(3, 0));
    expect(chips.at(-1)).toEqual({ name: 'Dash', left: 0 });
    expect(chips[0]?.left).toBe(120);
  });
  it('formats cooldowns as name plus whole seconds (rounded up) and ready as ok', () => {
    expect(foeChipText({ name: 'X', left: 120 })).toBe('X 3s');
    expect(foeChipText({ name: 'X', left: 121 })).toBe('X 3s');
    expect(foeChipText({ name: 'X', left: 1 })).toBe('X 1s');
    expect(foeChipText({ name: 'X', left: 0 })).toBe('X ok');
  });
  it('has no Dash time without an active hero and hides with no bar', () => {
    expect(foeChips(bar(0, 0), ar(-1, 40)).at(-1)?.left).toBe(0);
    expect(foeSegments(foeChips(undefined, ar(1, 0)))).toEqual([]);
  });
  it('colours the label dim, ready entries green and cooling entries amber, with no Super segment', () => {
    const segs = foeSegments([{ name: 'A', left: 100 }, { name: 'Dash', left: 0 }]);
    expect(segs).toEqual([
      { text: 'FOE', color: FOE_LABEL_COLOR, alpha: FOE_TRAY_ALPHA * FOE_LABEL_ALPHA },
      { text: 'A 2s', color: FOE_COOLING_COLOR, alpha: FOE_TRAY_ALPHA },
      { text: 'Dash ok', color: FOE_OK_COLOR, alpha: FOE_TRAY_ALPHA },
    ]);
    expect(segs.some((s) => s.text.includes('Super'))).toBe(false);
  });
  it('goes white in high contrast', () => {
    expect(foeSegments([{ name: 'A', left: 0 }], true)).toHaveLength(2);
    expect(foeSegments([{ name: 'A', left: 0 }], true).every((s) => s.color === '#ffffff')).toBe(true);
  });
});

describe('where the foe tray hangs', () => {
  it('ends at the right bar for side 0, whose foe is on the right', () => {
    const got = drawn(0);
    expect(got.map((t) => t.text)).toEqual(['FOE', 'Lance 2s', 'Dash ok']);
    expect(got.at(-1)?.right).toBe(slimBar(1).maxX);
    expect(got.every((t) => t.left >= slimBar(1).minX)).toBe(true);
  });

  it('is labelled P2, not FOE, with two players at one screen', () => {
    expect(drawn(0, true).map((t) => t.text)).toEqual(['P2', 'Lance 2s', 'Dash ok']);
  });

  it('starts at the left bar for side 1, whose foe is on the left', () => {
    const got = drawn(1);
    expect(got[0]).toMatchObject({ text: 'FOE', left: slimBar(0).minX });
    expect(got.every((t) => t.right <= slimBar(0).maxX)).toBe(true);
    expect([...got].sort((a, b) => a.left - b.left).map((t) => t.text)).toEqual(['FOE', 'Lance 2s', 'Dash ok']);
  });
});
