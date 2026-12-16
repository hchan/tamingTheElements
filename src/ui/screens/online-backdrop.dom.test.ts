// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { screenSplashCounterKey } from './screen-backdrop';
import { ONLINE_SPLASH_COUNTER_KEY, onlineBackdrop } from './online-backdrop';
import { allowDisabledFileLoads, flushMicrotasks, stubIndexFetch } from './splash-backdrop-testkit';

allowDisabledFileLoads();

beforeEach(() => { sessionStorage.clear(); resetSplashIndexCache(); });
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const visit = async (): Promise<HTMLElement> => {
  const node = document.createElement('div');
  onlineBackdrop(node);
  await flushMicrotasks(8);
  return node;
};
const bg = (n: HTMLElement): string => n.style.getPropertyValue('--splash-bg');

describe('Online lobby backdrop', () => {
  it('shares the screenBackdrop counter key', () => {
    expect(screenSplashCounterKey('online')).toBe(ONLINE_SPLASH_COUNTER_KEY);
  });

  it('rotates the online splashes by the session counter and counts each visit', async () => {
    stubIndexFetch({ online: { fire: 'img/splash/online-fire.webp', air: 'img/splash/online-air.webp' } });
    const a = await visit();
    expect(a.dataset['splash']).toBe('online');
    expect(bg(a)).toContain('online-air.webp');
    expect(bg(await visit())).toContain('online-fire.webp');
    expect(bg(await visit())).toContain('online-air.webp');
    expect(sessionStorage.getItem(ONLINE_SPLASH_COUNTER_KEY)).toBe('3');
  });

  it('does not read the help counter', async () => {
    stubIndexFetch({ online: { air: 'a.webp', fire: 'f.webp' } });
    sessionStorage.setItem('tte.helpSplash', '1');
    expect(bg(await visit())).toContain('a.webp');
  });

  it('falls back to arena art when there is no online art', async () => {
    stubIndexFetch({});
    const a = await visit();
    expect(a.dataset['splash']).toBe('online');
    expect(bg(a)).toContain('arena-');
  });

  it.each([
    ['abc', '1'],
    ['-3', '1'],
    ['2.7', '3'],
    ['1e21', '1'],
  ])('recovers from stored counter %j (next value %j)', async (stored, next) => {
    stubIndexFetch({});
    sessionStorage.setItem(ONLINE_SPLASH_COUNTER_KEY, stored);
    await visit();
    expect(sessionStorage.getItem(ONLINE_SPLASH_COUNTER_KEY)).toBe(next);
  });

  it.each(['getItem', 'setItem'] as const)('still shows a backdrop when sessionStorage.%s throws', async (method) => {
    stubIndexFetch({});
    vi.spyOn(sessionStorage, method).mockImplementation(() => { throw new Error('denied'); });
    expect(bg(await visit())).toContain('arena-');
  });
});
