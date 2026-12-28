import { describe, expect, it } from 'vitest';
import { readMainCss } from './css-source';

const css = readMainCss();

describe('touch button overlay CSS', () => {
  it('places buttons as transparent absolute overlays over the canvas boxes, never docked to the right', () => {
    const block = css.slice(css.indexOf('button.touchBtn,'), css.indexOf('button.touchBtn:focus-visible'));
    expect(block).toContain('position: absolute');
    expect(block).toContain('visibility: hidden');
    expect(block).toContain('background: transparent');
    expect(block).toMatch(/min-width: 48px;\s*min-height: 48px;/);
    expect(block).not.toMatch(/right:/);
    expect(css).not.toContain("data-touch-side='right'] button.touchBtn");
  });
});

describe('first-run card vs the action bar', () => {
  it('sits above the action bar (80/720 of the picture) in the strip block', () => {
    // The base rule places the card from the picture; the strip block must not override it (tall windows covered the bar).
    const start = css.indexOf('@media (min-height: 501px) {', css.indexOf('\n.firstRunHint {'));
    expect(start).toBeGreaterThan(-1);
    expect(css.slice(start, css.indexOf('@media (max-height: 500px)', start))).not.toMatch(/\sbottom:/);
    const base = css.slice(css.indexOf('\n.firstRunHint {'), css.indexOf('}', css.indexOf('\n.firstRunHint {')));
    const m = /bottom: calc\(var\(--picture-foot\) \+ max\(var\(--picture-h\) \* ([\d.]+), var\(--bar-lift, 0px\)\) \+ (\d+)px\);/.exec(base);
    expect(m).not.toBeNull();
    // At least 8px above the bar at every height the block covers.
    for (const height of [501, 720, 800, 1440]) {
      const cardBottom = Number(m?.[1]) * height + Number(m?.[2]);
      expect(cardBottom - (80 / 720) * height, `gap above the bar at ${String(height)}px`).toBeGreaterThanOrEqual(8);
    }
  });

  it('scales its base font with the window height instead of a fixed 11px (qa-r125)', () => {
    const start = css.indexOf('.firstRunHint {');
    const block = css.slice(start, css.indexOf('}', start));
    expect(block).toMatch(/font-size: clamp\(16px, [\d.]+vh, \d+px\);/);
  });
});
