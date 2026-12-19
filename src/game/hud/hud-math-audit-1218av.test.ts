import { describe, expect, it } from 'vitest';
import { benchPortraitRect, barGrain, chipRowTop, comboKey, comboRightX, edgeGrainFlecks, fitPortrait, hudOnPage, regenAnchor } from './hud-math';

describe('hud-math exact values (1218av)', () => {
  it('pins bench portrait rects and regen anchors', () => {
    expect(benchPortraitRect(0, 0)).toEqual({ x: 215, y: 24, size: 26 });
    expect(benchPortraitRect(1, 0)).toEqual({ x: 855, y: 24, size: 26 });
    expect(benchPortraitRect(0, 3)).toEqual({ x: 215, y: 133, size: 26 });
    expect(regenAnchor(0, { maxX: 100, y: 50 })).toEqual({ x: 110, y: 50 });
    expect(regenAnchor(1, { maxX: 100, y: 50 })).toEqual({ x: 748, y: 50 });
  });
  it('pins chip row top, combo key and combo right edge boundaries', () => {
    expect(chipRowTop(10, { text: 'a', y: 20.2, height: 5 })).toBe(28);
    expect(chipRowTop(10, { text: '', y: 20, height: 5 })).toBe(10);
    expect(comboKey(3, 12.5)).toBe(300013);
    expect(comboRightX(1280, 20, undefined)).toBe(1260);
    expect(comboRightX(1280, 20, 1000)).toBe(992);
    expect(comboRightX(1280, 20, 1270)).toBe(1260);
  });
  it('pins page placement and portrait fit', () => {
    expect(hudOnPage({ left: 10, top: 20, width: 1000, height: 800 }, 960, 720)).toEqual({ hudLeft: 30, hudTop: 150, k: 0.75 });
    expect(hudOnPage({ left: 10, top: 20, width: 1000, height: 800 }, 960, 900)).toEqual({ hudLeft: 30, hudTop: 20, k: 0.75 });
    expect(fitPortrait(100, 50, 10, 20, 52)).toEqual({ x: 10, y: 33, w: 52, h: 26 });
  });
  it('pins grain flecks', () => {
    expect(barGrain({ y: 30, line: 9 }, [[0, 40]]).map((f) => [f.x, f.y, f.color, f.alpha])).toEqual([[0, 26, 657414, 0.35], [15, 29, 13616296, 0.14], [18, 29, 657414, 0.35], [36, 26, 657414, 0.35], [39, 29, 657414, 0.35]]);
    expect(edgeGrainFlecks(6).map((f) => [f.x, f.y, f.color])).toEqual([[907, 493, 4860444], [143, 719, 656130], [1226, 174, 656130], [571, 606, 656130], [21, 12, 656130], [1062, 309, 4860444]]);
  });
});
