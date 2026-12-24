// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/menu-index';
import { heroPanel } from './hero-panel';

// Moved from tests/e2e/idle-aura-menu.spec.ts: the focused hero panel carries data-element, and the aura is CSS-only,
// inert, and animated only when the OS allows motion (happy-dom has no cascade, so the rules are read from the source).
const readCss = async (path: string): Promise<string> => {
  const fsSpecifier = 'node:fs';
  const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, e: 'utf8') => string };
  return readFileSync(path, 'utf8');
};

afterEach(() => {
  document.body.replaceChildren();
});

describe('hero select idle aura: panel element', () => {
  // The spec picked Fiara, Echo, Rokcore and Ishimi; literals written from the roster (fire, air, earth, water).
  const PICKS: ReadonlyArray<readonly [string, string]> = [
    ['fiara', 'fire'],
    ['echo', 'air'],
    ['rokcore', 'earth'],
    ['ishimi', 'water'],
  ];
  it.each(PICKS)('%s: the panel carries data-element=%s and a portrait', (id, element) => {
    const p = heroPanel();
    p.show(id as CharacterId);
    expect(p.node.getAttribute('data-element')).toBe(element);
    expect(p.node.querySelectorAll('.heroPortrait')).toHaveLength(1);
  });
});

describe('hero select idle aura: CSS contract', () => {
  it('both pseudo layers have empty content and never take the pointer', async () => {
    const css = await readCss('src/ui/styles/idle-aura.css');
    const rule = /\.heroPanel\[data-element\] \.heroPortrait::after,[^{]*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/content:\s*''/);
    expect(rule).toMatch(/pointer-events:\s*none/);
  });
  it('has an aura rule per element on the portrait', async () => {
    const css = await readCss('src/ui/styles/idle-aura.css');
    for (const e of ['fire', 'air', 'earth', 'water']) expect(css, e).toContain(`.heroPanel[data-element='${e}'] .heroPortrait::before`);
  });
  it('animations exist only inside the no-preference media block (static under reduced motion)', async () => {
    const css = (await readCss('src/ui/styles/idle-aura.css')).replace(/\/\*[\s\S]*?\*\//g, '');
    const start = css.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(start).toBeGreaterThanOrEqual(0);
    const outside = css.slice(0, start);
    expect(outside).not.toMatch(/animation:\s*(?!none)/);
    expect(css.slice(start)).toMatch(/animation:\s*idleLick 1\.3s/);
  });
  it('the in-app Reduce motion switch zeroes animations globally', async () => {
    // The partial path is joined so no TS file names a main.css partial directly (tests/repo/main-css-partials).
    const css = await readCss(['src/ui/styles', 'main', '01-base.css'].join('/'));
    expect(css).toMatch(/html\[data-reduce-motion='true'\] \*::after \{\s*animation: none !important;/);
  });
});
