import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import type { RenderActionBar } from '@core/index';
import { LOCAL_SIDE_KEY, LOCAL_TWO_KEY } from '../platform/local-side';
import { FOE_COOLING_COLOR, FOE_LABEL_COLOR, FOE_OK_COLOR, FOE_TRAY_ALPHA, FoeTray, foeChipText, foeChips, foeSegments } from './foe-tray';
import { HudChrome } from './hud-chrome';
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
  it('colours the label pale, ready entries green and cooling entries amber, with no Super segment', () => {
    const segs = foeSegments([{ name: 'A', left: 100 }, { name: 'Dash', left: 0 }]);
    expect(segs).toEqual([
      { text: 'FOE', color: FOE_LABEL_COLOR, alpha: FOE_TRAY_ALPHA },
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

type Rgb = readonly [number, number, number];
const rgb = (hex: number): Rgb => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const over = (top: Rgb, alpha: number, under: Rgb): Rgb => [0, 1, 2].map((i) => top[i as 0] * alpha + under[i as 0] * (1 - alpha)) as unknown as Rgb;
const luminance = (c: Rgb): number => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as unknown as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb): number => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

/** What the HUD really draws behind a point at height `y`: the top scrim's bands that cover it, laid over the sky. */
function backingAt(y: number, sky: Rgb): Rgb {
  let under = sky;
  let fill: [number, number] = [0, 0];
  const g = {
    setDepth: () => g,
    fillStyle: (color: number, alpha: number) => { fill = [color, alpha]; return g; },
    fillRect: (_x: number, top: number, _w: number, h: number) => { if (y >= top && y < top + h) under = over(rgb(fill[0]), fill[1], under); return g; },
  };
  new HudChrome({ add: { graphics: () => g as never } }).drawScrim();
  return under;
}

describe('the FOE label can be read', () => {
  // White and black bound every arena sky, from the palest day to the darkest night. The tray sits at y 60 (foe-tray.ts).
  it.each([['the lightest sky', 0xffffff], ['the darkest sky', 0x000000]] as const)('is at least 4.5:1 over %s, in normal and high contrast', (_name, sky) => {
    const backing = backingAt(60, rgb(sky));
    expect(backing).not.toEqual(rgb(sky)); // the scrim is really there
    for (const highContrast of [false, true]) {
      const label = foeSegments([{ name: 'Dash', left: 0 }], highContrast)[0];
      const ink = over(rgb(Number.parseInt((label?.color ?? '#000000').slice(1), 16)), label?.alpha ?? 0, backing);
      expect(contrast(ink, backing), highContrast ? 'high contrast' : 'normal').toBeGreaterThanOrEqual(4.5);
    }
  });
});
