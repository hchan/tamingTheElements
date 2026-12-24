// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "handleDisabledFileLoadingAsSuccess": true } }
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MENU_SHOWCASE_ID, mountShowcase } from './menu-showcase';

// Moved from tests/e2e/menu-showcase.spec.ts: seeded hero choice, three heroes on a wide screen, an inert layer, and no
// animation under reduced motion. Button hit-testing (elementFromPoint) needs layout and stays page-level.
afterEach(() => {
  document.body.replaceChildren();
  document.head.querySelector('#menuShowcaseCss')?.remove();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

function heroesFor(search: string, width: number, height: number): string[] {
  window.history.replaceState(null, '', `/${search}`);
  vi.stubGlobal('innerWidth', width);
  vi.stubGlobal('innerHeight', height);
  const host = document.createElement('div');
  document.body.append(host);
  const off = mountShowcase(host);
  const heroes = [...host.querySelectorAll<HTMLElement>('.scSlot')].map((s) => s.dataset['hero'] ?? '');
  off();
  return heroes;
}

describe('menu showcase seed and viewport', () => {
  it('the same ?seed= shows the same heroes, another seed can differ', () => {
    const a = heroesFor('?seed=7', 1280, 720);
    expect(a).toHaveLength(2);
    expect(heroesFor('?seed=7', 1280, 720)).toEqual(a);
    const others = [1, 2, 3, 4, 5, 6].map((s) => heroesFor(`?seed=${String(s)}`, 1280, 720).join());
    expect(new Set([a.join(), ...others]).size).toBeGreaterThan(1);
  });

  it('shows 2 images on desktop and 3 on a wide screen', () => {
    for (const [w, h, count] of [[1280, 720, 2], [2560, 1440, 3]] as const) {
      window.history.replaceState(null, '', '/?seed=7');
      vi.stubGlobal('innerWidth', w);
      vi.stubGlobal('innerHeight', h);
      const host = document.createElement('div');
      document.body.append(host);
      const off = mountShowcase(host);
      expect(host.querySelectorAll(`#${MENU_SHOWCASE_ID} img`), `${String(w)}x${String(h)}`).toHaveLength(count);
      off();
      host.remove();
    }
  });

  it('the layer is aria-hidden and never takes the pointer (inline, before the stylesheet lands)', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const off = mountShowcase(host);
    const layer = host.querySelector<HTMLElement>(`#${MENU_SHOWCASE_ID}`);
    expect(layer?.getAttribute('aria-hidden')).toBe('true');
    expect(layer?.style.pointerEvents).toBe('none');
    off();
  });

  it('the stylesheet animates only under no-preference and not with the in-app Reduce motion switch', async () => {
    const fsSpecifier = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, e: 'utf8') => string };
    const css = readFileSync('public/assets/css/menu-showcase.css', 'utf8');
    const start = css.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(start).toBeGreaterThanOrEqual(0);
    expect(css.slice(0, start)).not.toMatch(/animation:/);
    expect(css.slice(start)).toContain("html:not([data-reduce-motion='true']) .scFlip img");
  });
});
