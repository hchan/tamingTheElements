// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CharacterId } from '@core/index';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { allowDisabledFileLoads, flushMicrotasks, stubIndexFetch } from './splash-backdrop-testkit';
import { tourPickView } from './tour';

allowDisabledFileLoads();

const RACES = ['sindarosa', 'rokcore', 'lavax'] as CharacterId[];
const index = { hero: { earth: 'img/splash/hero-earth.webp', fire: 'img/splash/hero-fire.webp' } };
const flush = (): Promise<void> => flushMicrotasks(8);

afterEach(() => {
  window.dispatchEvent(new Event('hashchange'));
  document.body.replaceChildren();
  resetSplashIndexCache();
  vi.unstubAllGlobals();
});

const mount = (): HTMLElement => {
  stubIndexFetch(index);
  const page = tourPickView({ races: RACES, current: ['rokcore', 'sindarosa', 'lavax'], onStart: vi.fn() });
  document.body.append(page);
  return page;
};
const pick = (n: 1 | 2 | 3, value: string): void => {
  const s = document.getElementById(`arcadeHero${String(n)}`) as HTMLSelectElement;
  s.value = value;
  s.dispatchEvent(new Event('change', { bubbles: true }));
};
const bg = (page: HTMLElement): string => page.style.getPropertyValue('--splash-bg');

describe('World Tour picker backdrop', () => {
  it('wears the hero splash group of Hero 1 and follows it, not Hero 2', async () => {
    const page = mount();
    pick(1, 'rokcore');
    await flush();
    expect(page.dataset['splash']).toBe('hero');
    expect(bg(page)).toContain('img/splash/hero-earth.webp');
    pick(2, 'lavax');
    await flush();
    expect(bg(page)).toContain('img/splash/hero-earth.webp');
    pick(1, 'lavax');
    await flush();
    expect(bg(page)).toContain('img/splash/hero-fire.webp');
  });

  it('keeps the newest hero when Hero 1 changes before the splash index has landed', async () => {
    const page = mount();
    pick(1, 'rokcore');
    pick(1, 'lavax');
    await flush();
    expect(page.dataset['splash']).toBe('hero');
    expect(bg(page)).toContain('img/splash/hero-fire.webp');
  });

  it('is cleared when the Hero 1 slot is empty', async () => {
    const page = mount();
    pick(1, 'rokcore');
    await flush();
    expect(page.dataset['splash']).toBe('hero');
    pick(1, '');
    await flush();
    expect(page.dataset['splash']).toBeUndefined();
    expect(bg(page)).toBe('');
  });

  it('is cleared when leaving the page', async () => {
    const page = mount();
    pick(1, 'rokcore');
    await flush();
    expect(page.dataset['splash']).toBe('hero');
    window.dispatchEvent(new Event('hashchange'));
    expect(page.dataset['splash']).toBeUndefined();
    expect(bg(page)).toBe('');
  });

  it('has a style that paints the art on this page, except in high contrast', async () => {
    const fsSpecifier = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as {
      readFileSync: (path: string, encoding: 'utf8') => string;
    };
    const css = readFileSync('src/ui/styles/tour-pick.css', 'utf8');
    const rule = /html:not\(\[data-high-contrast='true'\]\) #menu #tourPick\[data-splash='hero'\] \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('var(--splash-bg)');
  });
});
