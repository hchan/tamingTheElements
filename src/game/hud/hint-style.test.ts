import { describe, expect, it } from 'vitest';
import { HINT_CSS, HINT_STYLE } from './hint-style';

// arena-tutorial-hint-text-contrast: the Snag line over the bar sat on an 88% plate with tan text and no outline; on the warm fire and
// earth floors it washed out. Pin an opaque plate, >= 7:1 text, and a text stroke.
const lum = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
};

describe('hint style', () => {
  it('has an opaque plate (alpha ff)', () => {
    expect(HINT_STYLE.backgroundColor).toMatch(/^#[0-9a-f]{6}ff$/i);
  });
  it('has at least 7:1 text contrast on the plate', () => {
    const [a, b] = [lum(HINT_STYLE.color), lum(HINT_STYLE.backgroundColor.slice(0, 7))].sort((x, y) => y - x) as [number, number];
    expect((a + 0.05) / (b + 0.05)).toBeGreaterThanOrEqual(7);
  });
  it('outlines the text', () => {
    expect(HINT_STYLE.stroke).toBe('#000000');
    expect(HINT_STYLE.strokeThickness).toBeGreaterThanOrEqual(3);
  });
});

describe('hint css (DOM "Press to join in" line)', () => {
  it('carries the same plate, text colour and an outline', () => {
    expect(HINT_CSS).toContain(`color:${HINT_STYLE.color}`);
    expect(HINT_CSS).toContain(`background:${HINT_STYLE.backgroundColor.slice(0, 7)}`);
    expect(HINT_CSS).toContain('text-shadow:');
  });
});
