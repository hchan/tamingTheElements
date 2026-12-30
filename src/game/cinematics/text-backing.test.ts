import { describe, expect, it } from 'vitest';
import { TEXT_BACKING } from '@game/cinematics/text-backing';

const linear = (c: number): number => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);

describe('story text backing', () => {
  it('keeps white text above 4.5:1 over a pure white picture, and lets the picture through', () => {
    const [r = 0, g = 0, b = 0, a = 0] = (TEXT_BACKING.backgroundColor.slice(1).match(/../g) ?? []).map((h) => parseInt(h, 16));
    const over = (c: number): number => linear((c * a) / 255 + 255 * (1 - a / 255));
    const luminance = 0.2126 * over(r) + 0.7152 * over(g) + 0.0722 * over(b);
    expect(1.05 / (luminance + 0.05)).toBeGreaterThan(4.5);
    expect(a).toBeLessThan(255);
  });
});
