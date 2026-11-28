// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { helpScreen } from './help';
import { HELP_SPLASH_COUNTER_KEY } from './help-backdrop';

(window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } } }).happyDOM.settings.handleDisabledFileLoadingAsSuccess = true;

const flush = async (): Promise<void> => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
const stub = (index: unknown): void => {
  vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, json: () => Promise.resolve(index) }));
};
const head = (): HTMLElement => {
  const root = document.createElement('div');
  document.body.append(root);
  helpScreen().mount(root);
  return root.querySelector<HTMLElement>('header.helpHead') as HTMLElement;
};

beforeEach(() => { sessionStorage.clear(); resetSplashIndexCache(); });
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); });

describe('Help header backdrop', () => {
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
