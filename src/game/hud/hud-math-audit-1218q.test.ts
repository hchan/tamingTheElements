import { describe, expect, it } from 'vitest';
import { BENCH_TOP, HUD_EDGE_DIM, HUD_GRAIN_LIGHT, HUD_INK, HUD_INK_CSS, PORTRAIT, PORTRAIT_Y, barGrain, chipRowTop, comboKey, comboRightX, edgeGrainFlecks, hudOnPage, portraitX } from './hud-math';

describe('hud-math exact values (audit 1218q)', () => {
  it('pins constants and portrait anchors', () => {
    expect([HUD_INK, HUD_INK_CSS, HUD_GRAIN_LIGHT, HUD_EDGE_DIM, PORTRAIT, PORTRAIT_Y, BENCH_TOP]).toEqual([0x0a0806, '#0a0806', 0xcfc4a8, 0x6b6558, 52, 44, 24]);
    expect([portraitX(0), portraitX(1)]).toEqual([30, 1208]);
  });
  it('comboKey packs hits and rounded damage', () => {
    expect(comboKey(3, 250.4)).toBe(300250);
    expect(comboKey(3, 250.5)).toBe(300251);
    expect(comboKey(0, 0)).toBe(0);
  });
  it('chipRowTop', () => {
    expect(chipRowTop(40, undefined)).toBe(40);
    expect(chipRowTop(40, { text: '', y: 100, height: 20 })).toBe(40);
    expect(chipRowTop(40, { text: 'HP', y: 30, height: 10.2 })).toBe(43);
    expect(chipRowTop(40, { text: 'HP', y: 30, height: 20 })).toBe(52);
  });
  it('comboRightX', () => {
    expect(comboRightX(1280, 20, undefined)).toBe(1260);
    expect(comboRightX(1280, 20, 1200)).toBe(1192);
    expect(comboRightX(1280, 20, 1200.9)).toBe(1192);
    expect(comboRightX(1280, 20, 1400)).toBe(1260);
  });
  it('hudOnPage letterboxes in both axes', () => {
    expect(hudOnPage({ left: 0, top: 0, width: 1280, height: 720 }, 1280, 720)).toEqual({ hudLeft: 0, hudTop: 0, k: 1 });
    expect(hudOnPage({ left: 10, top: 5, width: 1000, height: 800 }, 640, 720)).toEqual({ hudLeft: 10 + (1000 - 640) / 2, hudTop: 5 + (800 - 360) / 2, k: 0.5 });
    expect(hudOnPage({ left: 10, top: 5, width: 1000, height: 800 }, 640, 1000).hudTop).toBe(5);
  });
  it('barGrain is a pinned still pattern', () => {
    expect(barGrain({ y: 20, line: 9 }, [[10, 40]])).toEqual([
      { x: 10, y: 22, color: HUD_INK, alpha: 0.35 },
      { x: 13, y: 16, color: HUD_INK, alpha: 0.35 },
      { x: 28, y: 19, color: HUD_GRAIN_LIGHT, alpha: 0.14 },
      { x: 31, y: 22, color: HUD_INK, alpha: 0.35 },
      { x: 34, y: 16, color: HUD_INK, alpha: 0.35 },
    ]);
    expect(barGrain({ y: 20, line: 9 }, [])).toEqual([]);
  });
  it('edgeGrainFlecks is a pinned still pattern', () => {
    expect(edgeGrainFlecks().length).toBe(2600);
    expect(edgeGrainFlecks(5)).toEqual([
      { x: 907, y: 493, color: 0x4a2a1c, alpha: 0.5 },
      { x: 143, y: 719, color: 0x0a0302, alpha: 0.5 },
      { x: 1226, y: 174, color: 0x0a0302, alpha: 0.5 },
      { x: 571, y: 606, color: 0x0a0302, alpha: 0.5 },
      { x: 21, y: 12, color: 0x0a0302, alpha: 0.5 },
    ]);
  });
});
