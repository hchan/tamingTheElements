// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { arcadeResultsView } from './arcade-versus';
import type { CharacterId } from '@core/index';

(window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } } }).happyDOM.settings.handleDisabledFileLoadingAsSuccess = true;

const index = { win: { earth: 'img/splash/win-earth.webp' }, lose: { earth: 'img/splash/lose-earth.webp' } };
const flush = async (): Promise<void> => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
const view = (tone: 'win' | 'loss' | 'draw' | undefined, id: string = 'rokcore'): HTMLElement =>
  arcadeResultsView({ heading: 'h', summary: 's', onRematch: vi.fn(), onChange: vi.fn(), tone, winner: { id: id as CharacterId, name: 'n' } });

afterEach(() => {
  document.body.replaceChildren();
  resetSplashIndexCache();
  vi.unstubAllGlobals();
});

describe('match-end backdrop', () => {
  it('win uses the win cell, loss the lose cell, keyed to the hero element', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, json: () => Promise.resolve(index) }));
    const win = view('win');
    const loss = view('loss');
    await flush();
    expect(win.dataset['splash']).toBe('win');
    expect(win.style.getPropertyValue('--splash-bg')).toContain('win-earth');
    expect(loss.dataset['splash']).toBe('lose');
    expect(loss.style.getPropertyValue('--splash-bg')).toContain('lose-earth');
  });

  it('falls back to the arena art when the index cannot load; stays plain with no hero', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const page = view('win');
    const none = arcadeResultsView({ heading: 'h', summary: 's', onRematch: vi.fn(), onChange: vi.fn() });
    await flush();
    expect(page.dataset['splash']).toBe('win');
    expect(page.style.getPropertyValue('--splash-bg')).toContain('arena');
    expect(none.dataset['splash']).toBeUndefined();
  });
});
