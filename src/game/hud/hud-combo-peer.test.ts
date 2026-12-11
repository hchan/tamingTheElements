import { describe, expect, it } from 'vitest';
import { HUD_WIDTH } from './bars';
import { comboBandX, peerComboRect } from './hud-combo';
import { comboRightX } from './hud-math';

const COMBO_MARGIN = 24;

describe('comboBandX', () => {
  it('team 0 sits at the left margin', () => {
    expect(comboBandX(0, 900)).toBe(COMBO_MARGIN);
  });
  it('team 1 sits at the right edge left of the pause button', () => {
    expect(comboBandX(1, 900)).toBe(comboRightX(HUD_WIDTH, COMBO_MARGIN, 900));
    expect(comboBandX(1, 0)).toBe(comboRightX(HUD_WIDTH, COMBO_MARGIN, 0));
  });
});

describe('peerComboRect', () => {
  it('is centred on targetX with its bottom at targetY, and fills the given rect', () => {
    const into = { x: 0, y: 0, w: 0, h: 0 };
    const r = peerComboRect(200, 80, 60, 20, into);
    expect(r).toBe(into);
    expect(r).toEqual({ x: 170, y: 60, w: 60, h: 20 });
  });
});
