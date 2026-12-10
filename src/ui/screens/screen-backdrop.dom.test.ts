// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { aboutScreen } from './about';
import { settingsScreen } from './settings';
import { fakeStore } from './settings-kit';
import { screenSplashCounterKey } from './screen-backdrop';
import { allowDisabledFileLoads, flushMicrotasks, stubIndexFetch } from './splash-backdrop-testkit';

allowDisabledFileLoads();

const INDEX = {
  credits: { air: 'img/splash/credits-air.webp', fire: 'img/splash/credits-fire.webp' },
  settings: { air: 'img/splash/settings-air.webp', fire: 'img/splash/settings-fire.webp' },
};
const flush = (): Promise<void> => flushMicrotasks(12);
const mount = (kind: 'about' | 'settings'): HTMLElement => {
  const root = document.createElement('div');
  document.body.append(root);
  if (kind === 'about') aboutScreen().mount(root);
  else settingsScreen(fakeStore()).mount(root);
  return root;
};

beforeEach(() => { sessionStorage.clear(); resetSplashIndexCache(); });
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); });

describe('Credits and Settings header backdrops', () => {
  it('About asks for the credits slot and rotates by the session counter', async () => {
    stubIndexFetch(INDEX);
    const a = mount('about'); await flush();
    const h = a.querySelector('h1') as HTMLElement;
    expect(h.dataset['splash']).toBe('credits');
    expect(h.style.getPropertyValue('--splash-bg')).toContain('credits-air.webp');
    const b = mount('about'); await flush();
    expect((b.querySelector('h1') as HTMLElement).style.getPropertyValue('--splash-bg')).toContain('credits-fire.webp');
    expect(sessionStorage.getItem(screenSplashCounterKey('credits'))).toBe('2');
  });

  it('Settings asks for the settings slot', async () => {
    stubIndexFetch(INDEX);
    const s = mount('settings'); await flush();
    const h = s.querySelector('h1') as HTMLElement;
    expect(h.dataset['splash']).toBe('settings');
    expect(h.style.getPropertyValue('--splash-bg')).toContain('settings-air.webp');
  });

  it('a failed fetch does not throw and falls back to the arena art', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('down')));
    const a = mount('about'); await flush();
    expect((a.querySelector('h1') as HTMLElement).style.getPropertyValue('--splash-bg')).toContain('arena-fire.webp');
  });

  it('About body text, link and credits sit inside the scrim panel, not loose on the page art', () => {
    const a = mount('about');
    const panel = a.querySelector('.menuPage > .aboutPanel');
    expect(panel).not.toBeNull();
    expect(panel?.querySelector('a.contactLink')).not.toBeNull();
    expect(panel?.querySelectorAll('ul.creditsList > li').length).toBeGreaterThan(1);
    expect(panel?.querySelectorAll('p').length).toBeGreaterThan(1);
    expect(a.querySelectorAll('.menuPage > p, .menuPage > ul').length).toBe(0);
  });
});
