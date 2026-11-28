// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetSplashIndexCache } from '../../game/platform/splash-art';
import { change, mount, sel } from './arcade-versus-kit';
import { enhanceStage } from './tour-select';
import { tourCardView } from './tour';
import type { CharacterId } from '@core/index';

(window as unknown as { happyDOM: { settings: { handleDisabledFileLoadingAsSuccess: boolean } } }).happyDOM.settings.handleDisabledFileLoadingAsSuccess = true;

const index = { team: { earth: 'img/splash/team-earth.webp' } };
const flush = async (): Promise<void> => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

afterEach(() => {
  document.body.replaceChildren();
  resetSplashIndexCache();
  vi.unstubAllGlobals();
});

const stubIndex = (): void => {
  vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, json: () => Promise.resolve(index) }));
};

describe('select-screen backdrops', () => {
  it('Versus picker: lead element picks the team cell, falls back to the arena, follows the lead', async () => {
    stubIndex();
    const page = mount(undefined, { player: 'rokcore' });
    await flush();
    expect(page.dataset['splash']).toBe('team');
    expect(page.style.getPropertyValue('--splash-bg')).toContain('img/splash/team-earth.webp');
    change(sel('arcadePlayer'), 'lavax');
    await flush();
    expect(page.style.getPropertyValue('--splash-bg')).toContain('img/arena-art/arena-fire.webp');
  });
  it('fetch failure still falls back to the arena art, silently', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const page = mount();
    await flush();
    expect(page.style.getPropertyValue('--splash-bg')).toContain('arena-art/arena-');
  });
  it('Tour select: the stage element backdrop; the Void gets none', async () => {
    stubIndex();
    const mk = (location: string): HTMLElement => {
      const c = tourCardView({ id: 'tourStage', heading: 'Stage', lines: [], facts: [], actions: [] });
      enhanceStage(c, { location, aiLevel: 'normal', opponents: ['lavax'] as CharacterId[] }, 1, 3, (id) => id);
      return c;
    };
    const earth = mk('earth');
    const voidCard = mk('void');
    await flush();
    expect(earth.dataset['splash']).toBe('team');
    expect(earth.style.getPropertyValue('--splash-bg')).toContain('team-earth.webp');
    expect(voidCard.dataset['splash']).toBeUndefined();
  });
});
