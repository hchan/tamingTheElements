import { describe, expect, it } from 'vitest';

import { readCssNoComments } from './css-source';
const css = readCssNoComments('src/ui/styles/main/16-settings-sections.css');

describe('Settings Save/Back bar stays on screen at 1280x720 with every section open', () => {
  it('pins the bar to the viewport bottom as well as the top', () => {
    const m = /#menu \.settingsBar \{([^}]*)\}/.exec(css);
    expect(m?.[1]).toMatch(/position:\s*sticky/);
    expect(m?.[1]).toMatch(/bottom:\s*0/);
  });
  it('keeps scrolled-to controls clear of the pinned bar (WCAG 2.4.11)', () => {
    const m = /html:has\(\.settingsBar\) \{([^}]*)\}/.exec(css);
    expect(m?.[1]).toMatch(/scroll-padding-bottom:\s*88px/);
  });
});
