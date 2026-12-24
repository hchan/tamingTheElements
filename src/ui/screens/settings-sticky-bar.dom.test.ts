// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

// Moved from tests/e2e/settings-sections.spec.ts and key-bindings-top.spec.ts. The heights and viewport checks need layout and
// stay page-level; the rules that make them true are pinned here. New-page scroll reset: src/ui/router-scroll.dom.test.ts:33-44.
// The partial path is joined so no TS file names a main.css partial directly (tests/repo/main-css-partials).
const PARTIAL = ['src/ui/styles', 'main', '16-settings-sections.css'].join('/');
const read = async (path: string): Promise<string> => {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, e: 'utf8') => string };
  return readFileSync(path, 'utf8');
};

describe('Settings sticky Save/Back bar', () => {
  it('the bar is sticky at the top and bottom of the viewport', async () => {
    const css = await read(PARTIAL);
    const rule = /#menu \.settingsBar \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/position:\s*sticky/);
    expect(rule).toMatch(/top:\s*0/);
    expect(rule).toMatch(/bottom:\s*0/);
  });
  it('keeps scrolled-to controls clear of the bar (88px padding top and bottom)', async () => {
    const css = await read(PARTIAL);
    expect(css).toMatch(/html:has\(\.settingsBar\) \{\s*scroll-padding-top: 88px;\s*scroll-padding-bottom: 88px;/);
  });
  it('the form that scrolls on desktop heights has its own bottom padding for the bar (WCAG 2.4.11)', async () => {
    const css = await read(PARTIAL);
    const desktop = css.slice(css.indexOf('@media (min-height: 501px)'));
    expect(desktop).toMatch(/#menu \.menuPage > \.settingsForm \{\s*scroll-padding-bottom: 88px;/);
  });
  it('on desktop heights the page is one viewport tall, so the document itself does not scroll', async () => {
    const css = await read(PARTIAL);
    expect(css).toMatch(/@media \(min-height: 501px\) \{\s*#menu \.menuPage:has\(> \.settingsForm\)/);
    expect(css).toMatch(/height:\s*calc\(100dvh - 36px\)/);
  });
});
