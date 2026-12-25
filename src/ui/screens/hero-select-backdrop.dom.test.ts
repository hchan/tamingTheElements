// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { change, mount, sel } from './arcade-versus-kit';
import { heroSelectBackdrop } from './hero-select-backdrop';
import { allowDisabledFileLoads, flushMicrotasks, stubIndexFetch } from './splash-backdrop-testkit';

allowDisabledFileLoads();

const index = { team: { earth: 'img/splash/team-earth.webp' }, hero: { earth: 'img/splash/hero-earth.webp' } };
const flush = (): Promise<void> => flushMicrotasks(8);

afterEach(() => {
  document.body.replaceChildren();
  resetSplashIndexCache();
  vi.unstubAllGlobals();
});

describe('hero-select backdrop', () => {
  it('shows the hero group for the lead hero and follows the lead', async () => {
    stubIndexFetch(index);
    const page = mount(undefined, { player: 'rokcore' });
    await flush();
    expect(page.dataset['splash']).toBe('hero');
    expect(page.style.getPropertyValue('--splash-bg')).toContain('img/splash/hero-earth.webp');
    change(sel('arcadePlayer'), 'lavax');
    await flush();
    expect(page.style.getPropertyValue('--splash-bg')).toContain('img/arena-art/arena-fire.webp');
  });

  it('keeps one hashchange listener however many lead changes and picker visits there are', async () => {
    stubIndexFetch(index);
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    // Picker, fight, results, picker again: the route never changes, so nothing fires the one-shot listeners.
    let last = document.createElement('div');
    for (let visit = 0; visit < 20; visit++) {
      last = document.createElement('div');
      heroSelectBackdrop(last, 'rokcore');
      heroSelectBackdrop(last, 'lavax');
    }
    await flush();
    const removed = new Set(remove.mock.calls.filter(([type]) => type === 'hashchange').map(([, fn]) => fn));
    const live = add.mock.calls.filter(([type, fn]) => type === 'hashchange' && !removed.has(fn));
    expect(live).toHaveLength(1);
    window.dispatchEvent(new Event('hashchange'));
    expect(last.dataset['heroSplash']).toBeUndefined();
    add.mockRestore();
    remove.mockRestore();
  });

  it('is cleared when leaving the screen', async () => {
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
