// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../platform/splash-art';
import { createLobbyView } from './online-lobby-view';
import { ONLINE_SPLASH_COUNTER_KEY } from '@ui/screens/online-backdrop';
import { allowDisabledFileLoads, flushMicrotasks, stubIndexFetch } from '@ui/screens/splash-backdrop-testkit';

allowDisabledFileLoads();

const flush = (): Promise<void> => flushMicrotasks(8);
const lobby = (): HTMLElement => {
  const noop = (): void => undefined;
  const root = createLobbyView({ host: noop, cancel: noop, join: noop }).root;
  document.body.append(root);
  return root;
};

beforeEach(() => { sessionStorage.clear(); resetSplashIndexCache(); });
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); });

describe('Online lobby backdrop', () => {
  it('uses the online splash entries and rotates by the session counter', async () => {
    stubIndexFetch({ online: { air: 'img/splash/online-air.webp', fire: 'img/splash/online-fire.webp' } });
    const a = lobby();
    await flush();
    expect(a.dataset['splash']).toBe('online');
    expect(a.style.getPropertyValue('--splash-bg')).toContain('online-air.webp');
    const b = lobby();
    await flush();
    expect(b.style.getPropertyValue('--splash-bg')).toContain('online-fire.webp');
    expect(sessionStorage.getItem(ONLINE_SPLASH_COUNTER_KEY)).toBe('2');
  });

  it('a failed fetch does not throw and falls back to the arena art, as the Help header does', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('down')));
    const a = lobby();
    await flush();
    expect(a.style.getPropertyValue('--splash-bg')).toContain('arena-fire.webp');
    expect(a.querySelector('#lobbyHost')).not.toBeNull();
  });
});
