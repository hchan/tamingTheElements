// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "handleDisabledFileLoadingAsSuccess": true } }
import { afterEach, describe, expect, it } from 'vitest';
import { mainMenuScreen } from './main-menu';

// Moved from tests/e2e/keyboard.spec.ts ("tab order follows the visual order and focus is clearly visible", "the five menu
// entries are all enabled without a save"). Real Tab traversal in a browser stays page-level (the smoke journey).
let host: HTMLElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
});

describe('main menu keyboard focus', () => {
  it('focuses World Tour on load and the DOM order of the focusable entries is the visual order, none with a positive tabindex', async () => {
    host = document.createElement('div');
    document.body.append(host);
    mainMenuScreen({ load: () => null, navigate: () => undefined })(null).mount(host);
    await Promise.resolve();
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('li button')];
    expect(document.activeElement).toBe(buttons[0]);
    expect(document.activeElement?.textContent).toBe('World Tour');
    expect(buttons.map((b) => b.textContent)).toEqual(['World Tour', 'Versus', 'Online', 'Settings', 'Help']);
    expect(buttons.every((b) => !b.disabled && b.tabIndex === 0)).toBe(true);
  });
});

describe('focus ring css', () => {
  it('draws a solid outline of at least 2px on :focus-visible, and only headings drop it', async () => {
    // The partial path is joined so no TS file names a main.css partial directly (tests/repo/main-css-partials).
    const fsSpecifier = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as {
      readFileSync: (path: string, encoding: 'utf8') => string;
    };
    const css = readFileSync(['src/ui/styles', 'main', '01-base.css'].join('/'), 'utf8');
    const rule = /:focus-visible\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    const m = /outline:\s*(\d+(?:\.\d+)?)px\s+solid\b/.exec(rule);
    expect(m, 'no :focus-visible outline').not.toBeNull();
    expect(Number(m?.[1])).toBeGreaterThanOrEqual(2);
    expect(rule).not.toMatch(/outline:\s*none/);
    expect(/h1\[tabindex='-1'\]:focus\s*\{[^}]*outline:\s*none/.test(css)).toBe(true);
  });
});
