import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readMainCss } from './css-source';

// The "More below" cue (data-more, markMoreBelow in src/ui/dom.ts) is a pill inside the Fight bar, so it never covers the intro line or a card.
describe('picker More below placement', () => {
  it('draws the pill inside the bar (::before, absolute, vertically centred)', () => {
    const css = readMainCss();
    const i = css.indexOf(".pickScroll[data-more] + .vsActions::before,\n.pickScroll[data-more] + .heroActions::before {");
    expect(i).toBeGreaterThanOrEqual(0);
    const rule = css.slice(i, css.indexOf('}', i));
    expect(rule).toMatch(/position:\s*absolute/);
    expect(rule).toMatch(/top:\s*50%/);
  });
  it('picker-compact.css reserves no strip above the bar for the pill', () => {
    const compact = readFileSync('src/ui/styles/picker-compact.css', 'utf8');
    expect(compact).not.toMatch(/\[data-more\]\s*\+\s*\.(vsActions|heroActions)/);
  });
});
