// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { helpScreen } from './help';
import { screenSplashCounterKey } from './screen-backdrop';
import { HELP_SPLASH_COUNTER_KEY } from './help-backdrop';

import { allowDisabledFileLoads, flushMicrotasks, stubIndexFetch } from './splash-backdrop-testkit';

allowDisabledFileLoads();

const flush = (): Promise<void> => flushMicrotasks(8);
const stub = stubIndexFetch;
const head = (): HTMLElement => {
  const root = document.createElement('div');
  document.body.append(root);
  helpScreen().mount(root);
  return root.querySelector<HTMLElement>('header.helpHead') as HTMLElement;
};

beforeEach(() => { sessionStorage.clear(); resetSplashIndexCache(); });
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); });

describe('Help header backdrop', () => {
  it('shares the screenBackdrop counter key', () => {
    expect(screenSplashCounterKey('help')).toBe(HELP_SPLASH_COUNTER_KEY);
  });

  it('uses the help splash and rotates by the session counter mod the available keys', async () => {
    stub({ help: { air: 'img/splash/help-air.webp', fire: 'img/splash/help-fire.webp' } });
    const a = head();
    await flush();
    expect(a.dataset['splash']).toBe('help');
    expect(a.style.getPropertyValue('--splash-bg')).toContain('help-air.webp');
    const b = head();
    await flush();
    expect(b.style.getPropertyValue('--splash-bg')).toContain('help-fire.webp');
    const c = head();
    await flush();
    expect(c.style.getPropertyValue('--splash-bg')).toContain('help-air.webp');
    expect(sessionStorage.getItem(HELP_SPLASH_COUNTER_KEY)).toBe('3');
  });

  it.each([
    ['abc', 'help-air.webp', '1'],
    ['-3', 'help-air.webp', '1'],
    ['2.7', 'help-water.webp', '3'],
  ])('treats stored counter %j as a sane count (garbage acts as 0, fractions floor)', async (stored, art, next) => {
    stub({ help: { air: 'img/splash/help-air.webp', fire: 'img/splash/help-fire.webp', water: 'img/splash/help-water.webp' } });
    sessionStorage.setItem(HELP_SPLASH_COUNTER_KEY, stored);
    const a = head();
    await flush();
    expect(a.style.getPropertyValue('--splash-bg')).toContain(art);
    expect(sessionStorage.getItem(HELP_SPLASH_COUNTER_KEY)).toBe(next);
  });

  it('falls back to arena art when there is no help art, and stays plain when the fetch fails', async () => {
    stub({});
    const a = head();
    await flush();
    expect(a.dataset['splash']).toBe('help');
    expect(a.style.getPropertyValue('--splash-bg')).toContain('arena-fire.webp');
    resetSplashIndexCache();
    vi.stubGlobal('fetch', () => Promise.reject(new Error('down')));
    const b = head();
    await flush();
    expect(b.style.getPropertyValue('--splash-bg')).toContain('arena-');
  });
});
