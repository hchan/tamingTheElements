import { describe, expect, it } from 'vitest';
import { TUTORIAL_CARD_ID, tutorialOverlay } from './tutorial-overlay';

// Pins e2e tutorial-hint-contrast-shot.spec.ts: the card plate is mostly opaque and the prompt text reads on it over the worst
// case backdrop (white) at WCAG 4.5:1. Both colours are inline styles set by the overlay, so jsdom sees what the browser computes.
const nums = (css: string): number[] => (/rgba?\(([^)]+)\)/.exec(css)?.[1] ?? '').split(/[ ,/]+/).filter(Boolean).map(Number);
const lin = (v: number): number => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const lum = (c: number[]): number => 0.2126 * lin(c[0] ?? 0) + 0.7152 * lin(c[1] ?? 0) + 0.0722 * lin(c[2] ?? 0);

describe('tutorial card contrast', () => {
  it('has a mostly opaque plate and prompt text at 4.5:1 over it on white', () => {
    const o = tutorialOverlay({ onSkip: () => undefined, reducedMotion: true });
    document.body.append(o.root);
    const card = document.getElementById(TUTORIAL_CARD_ID);
    const bg = nums(card?.style.backgroundColor ?? '');
    expect(bg[3] ?? 1).toBeGreaterThanOrEqual(0.8);
    const plate = [0, 1, 2].map((i) => (bg[i] ?? 0) * (bg[3] ?? 1) + 255 * (1 - (bg[3] ?? 1)));
    expect(o.root.style.color).toBe('#fff');
    const a = lum([255, 255, 255]);
    const b = lum(plate);
    expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
    o.root.remove();
  });
});
