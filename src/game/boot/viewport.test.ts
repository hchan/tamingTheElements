import { describe, expect, it } from 'vitest';
import { ACTION_BAR_HEIGHT, BAR_Y, SLOT_SIDE, slotX } from '../hud/action-bar';
import { HUD_HEIGHT, HUD_WIDTH, benchBar, mainBar, sideOffset } from '../hud/bars';
import { coreDisplayWidth, DEFAULT_RESOLUTION, LOGICAL_HEIGHT, LOGICAL_WIDTH, MAX_RESOLUTION, pickResolution, resolutionOf, viewHeight, viewWidth, wideViewWidth } from './viewport';
import type Phaser from 'phaser';

const sceneOf = (width: number, height: number): Phaser.Scene => ({ scale: { width, height } }) as unknown as Phaser.Scene;

describe('resolutionOf and viewHeight', () => {
  it(`is height/${String(LOGICAL_HEIGHT)} for the normal and wide views`, () => {
    expect(resolutionOf(sceneOf(1920, 1080))).toBe(1.5);
    expect(resolutionOf(sceneOf(2463, 1080))).toBe(1.5);
    expect(viewHeight(sceneOf(1920, 1080))).toBe(LOGICAL_HEIGHT);
    expect(viewHeight(sceneOf(2463, 1080))).toBe(LOGICAL_HEIGHT);
  });
  it(`is width/${String(LOGICAL_WIDTH)} for the tall view`, () => {
    expect(resolutionOf(sceneOf(1280, 1944))).toBe(1);
    expect(viewHeight(sceneOf(1280, 1944))).toBe(1944);
    expect(viewHeight(sceneOf(1536, 2332))).toBeCloseTo(1944, -1);
  });
});

describe('pickResolution', () => {
  it('rounds the device pixel ratio up and caps it', () => {
    expect(pickResolution(1)).toBe(DEFAULT_RESOLUTION);
    expect(LOGICAL_WIDTH * DEFAULT_RESOLUTION).toBe(1920);
    expect(LOGICAL_HEIGHT * DEFAULT_RESOLUTION).toBe(1080);
    expect(pickResolution(0.75)).toBe(DEFAULT_RESOLUTION);
    expect(pickResolution(1.25)).toBe(DEFAULT_RESOLUTION);
    expect(pickResolution(1.75)).toBe(2);
    expect(pickResolution(2)).toBe(2);
    expect(pickResolution(3)).toBe(MAX_RESOLUTION);
    expect(pickResolution(Number.NaN)).toBe(DEFAULT_RESOLUTION);
  });
  it('renders a 1x 1440p window at 2560x1440 instead of upscaling 1080p, and keeps 1080p windows at 1.5', () => {
    expect(pickResolution(1, 2560, 1440)).toBe(2);
    expect(pickResolution(1, 2560, 1300)).toBe(2);
    expect(pickResolution(1, 1920, 1080)).toBe(DEFAULT_RESOLUTION);
    expect(pickResolution(1, 2560, 1080)).toBe(DEFAULT_RESOLUTION);
    expect(pickResolution(1, 1280, 720)).toBe(DEFAULT_RESOLUTION);
    expect(pickResolution(1, 3840, 2160)).toBe(MAX_RESOLUTION);
    expect(pickResolution(2, 1280, 720)).toBe(2);
    expect(pickResolution(1, 0, 0)).toBe(DEFAULT_RESOLUTION);
  });
  it('gives 2560x1440 and 2560x1080 ultrawide backing stores within the 2x cap', () => {
    expect(LOGICAL_WIDTH * pickResolution(1, 2560, 1440)).toBe(2560);
    expect(LOGICAL_HEIGHT * pickResolution(1, 2560, 1440)).toBe(1440);
    expect(wideViewWidth(2560, 1080, 1920)).toBe(1706);
  });
});

describe('wideViewWidth', () => {
  it('fills a wide phone up to the world width and keeps 16:9 or taller screens at 1280', () => {
    // 844x390 phone landscape: the #game box is 844x370 (the 10 px edge band).
    expect(wideViewWidth(844, 370, 1920)).toBe(1642);
    expect(wideViewWidth(932, 410, 1920)).toBe(1636);
    expect(wideViewWidth(1280, 720, 1920)).toBe(LOGICAL_WIDTH);
    expect(wideViewWidth(1024, 768, 1920)).toBe(LOGICAL_WIDTH);
    expect(wideViewWidth(390, 844, 1920)).toBe(LOGICAL_WIDTH);
    // 32:9 is capped at the world, and a world no wider than 1280 never widens.
    expect(wideViewWidth(3840, 1080, 1920)).toBe(1920);
    expect(wideViewWidth(844, 370, 1280)).toBe(LOGICAL_WIDTH);
    expect(wideViewWidth(0, 0, 1920)).toBe(LOGICAL_WIDTH);
  });

  it('is even, so a 1.5 resolution gives a whole-pixel canvas', () => {
    for (let w = 700; w < 1400; w += 7) expect(wideViewWidth(w, 330, 1920) % 2).toBe(0);
  });
});

describe('HUD and action bar stay inside the logical game area', () => {
  it('bars span within 0..1280 and the top HUD within 0..100', () => {
    for (const team of [0, 1]) {
      const x = sideOffset(team);
      for (const g of [mainBar(x), ...[0, 1, 2, 3].map((i) => benchBar(x, i))]) {
        expect(g.minX).toBeGreaterThanOrEqual(0);
        expect(g.maxX).toBeLessThanOrEqual(HUD_WIDTH);
        expect(g.y).toBeLessThan(2 * HUD_HEIGHT);
      }
    }
    expect(HUD_WIDTH).toBe(LOGICAL_WIDTH);
  });

  it('seven action slots fit in the bottom bar', () => {
    expect(slotX(6) + SLOT_SIDE).toBeLessThanOrEqual(LOGICAL_WIDTH);
    expect(BAR_Y + ACTION_BAR_HEIGHT).toBe(LOGICAL_HEIGHT);
  });
});

describe('coreDisplayWidth', () => {
  const displayScene = (width: number, height: number, displayWidth: number): Phaser.Scene =>
    ({ scale: { width, height, displaySize: { width: displayWidth } } }) as unknown as Phaser.Scene;
  it('is the whole display width in a plain 1280x720 view', () => {
    expect(coreDisplayWidth(displayScene(1920, 1080, 960))).toBe(960);
  });
  it('scales the display width by 1280/viewWidth in the wide view', () => {
    // 2560x1080 at 1.5x = 1706.67 logical wide; the central box is 1280/viewWidth of the display.
    const scene = displayScene(2560, 1080, 1000);
    expect(coreDisplayWidth(scene)).toBeCloseTo((1000 * LOGICAL_WIDTH) / viewWidth(scene), 6);
    expect(coreDisplayWidth(scene)).toBeCloseTo(750, 6);
  });
});
