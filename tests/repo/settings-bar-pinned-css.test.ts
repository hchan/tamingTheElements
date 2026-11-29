import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(import.meta.dirname, '../../src/ui/styles/main/16-settings-sections.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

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
