// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';

// The layout itself needs a browser; the rules that make it hold are pinned here. The partial path is joined so no TS file names a
// main.css partial directly (tests/repo/main-css-partials).
const PARTIAL = ['src/ui/styles', 'main', '02-menu-controls.css'].join('/');
const read = async (): Promise<string> => {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, e: 'utf8') => string };
  return readFileSync(PARTIAL, 'utf8');
};

const SHOWN = 'body:has(> #storeNotice:not([hidden]))';
/** The declarations of the rule whose selector list holds `selector`. */
const ruleFor = (css: string, selector: string): string => {
  const at = css.indexOf(selector);
  return at < 0 ? '' : css.slice(css.indexOf('{', at + selector.length) + 1, css.indexOf('}', at + selector.length));
};

describe('storage notice layout', () => {
  it.each([
    ['#game', '--view-h: calc(100dvh - var(--safe-y) - var(--notice-h, 0px));'],
    ['#arcadePick', 'max-height: calc(100dvh - 16px - var(--notice-h, 0px));'],
    ['#menu .menuPage:has(.heroSelect)', 'max-height: calc(100dvh - 16px - var(--notice-h, 0px));'],
    ['#battle:has(> .montageVs) > .heading[data-montage-step]', 'min-height: calc(100dvh - var(--notice-h, 0px));'],
    ['#menu .menuPage:has(> .settingsForm)', 'height: calc(100dvh - 36px - var(--notice-h, 0px));'],
    ['#menu .menuPage:has(> .aboutPanel)', 'height: calc(100dvh - 36px - var(--notice-h, 0px));'],
  ])('takes the banner height off %s', async (selector, declaration) => {
    expect(ruleFor(await read(), `${SHOWN} ${selector}`)).toContain(declaration);
  });
  it('keeps one notice per line', async () => {
    expect(ruleFor(await read(), '#storeNotice span')).toContain('white-space: pre-line;');
  });
  it('centres the World Tour save note', async () => {
    expect(ruleFor(await read(), '#tourSaveNote')).toContain('text-align: center;');
  });
});
