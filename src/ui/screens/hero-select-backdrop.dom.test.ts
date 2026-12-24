// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { change, mount, sel } from './arcade-versus-kit';
import { allowDisabledFileLoads, flushMicrotasks, stubIndexFetch } from './splash-backdrop-testkit';

allowDisabledFileLoads();

const index = { team: { earth: 'img/splash/team-earth.webp' }, hero: { earth: 'img/splash/hero-earth.webp' } };
const flush = (): Promise<void> => flushMicrotasks(8);

afterEach(() => {
  document.body.replaceChildren();
  resetSplashIndexCache();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('hero-select backdrop (?ff=vsMontage)', () => {
  it('is absent with the flag off: the team backdrop stays', async () => {
    stubIndexFetch(index);
    const page = mount(undefined, { player: 'rokcore' });
    await flush();
    expect(page.dataset['splash']).toBe('team');
    expect(page.dataset['heroSplash']).toBeUndefined();
  });

  it('shows the hero group for the lead hero with the flag on and follows the lead', async () => {
    window.history.replaceState(null, '', '/?ff=vsMontage');
    stubIndexFetch(index);
    const page = mount(undefined, { player: 'rokcore' });
    await flush();
    expect(page.dataset['splash']).toBe('hero');
    expect(page.style.getPropertyValue('--splash-bg')).toContain('img/splash/hero-earth.webp');
    change(sel('arcadePlayer'), 'lavax');
    await flush();
    expect(page.style.getPropertyValue('--splash-bg')).toContain('img/arena-art/arena-fire.webp');
  });

  it('is cleared when leaving the screen', async () => {
    window.history.replaceState(null, '', '/?ff=vsMontage');
    stubIndexFetch(index);
    const page = mount(undefined, { player: 'rokcore' });
    await flush();
    expect(page.dataset['splash']).toBe('hero');
    window.dispatchEvent(new Event('hashchange'));
    expect(page.dataset['splash']).toBeUndefined();
    expect(page.dataset['heroSplash']).toBeUndefined();
    expect(page.style.getPropertyValue('--splash-bg')).toBe('');
  });
});
