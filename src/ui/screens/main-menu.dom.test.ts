// @vitest-environment happy-dom
// @vitest-environment-options { "settings": { "handleDisabledFileLoadingAsSuccess": true } }
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { MENU_ITEMS, mainMenuScreen, type MainMenuDeps } from './main-menu';
import { pressTab } from '../tab-wrap-kit';

let host: HTMLElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
  window.localStorage.clear();
});

function mount(deps: MainMenuDeps): { host: HTMLElement; unmount: () => void } {
  host = document.createElement('div');
  document.body.append(host);
  const s = mainMenuScreen(deps)(null);
  s.mount(host);
  return {
    host,
    unmount: () => {
      s.unmount();
    },
  };
}

describe('main menu in the DOM', () => {
  it('renders the five entries as enabled buttons in order, with the version stamp', () => {
    const { host: h } = mount({ load: () => null, navigate: () => undefined });
    const buttons = [...h.querySelectorAll<HTMLButtonElement>('li button')];
    expect(buttons.map((b) => b.textContent)).toEqual([
      'World Tour',
      'Versus',
      'Online',
      'Settings',
      'Help',
    ]);
    expect(buttons.map((b) => b.textContent)).toEqual(MENU_ITEMS.map((m) => m.label));
    expect(buttons.every((b) => !b.disabled)).toBe(true);
    expect(h.querySelector('#versionStamp')?.textContent).not.toBe('');
  });

  it('every button has a subline (data-sub + aria-describedby) and exactly one is featured', () => {
    const { host: h } = mount({ load: () => null, navigate: () => undefined });
    const buttons = [...h.querySelectorAll<HTMLButtonElement>('li button')];
    for (const b of buttons) {
      expect(b.dataset.sub).toBe(MENU_ITEMS.find((m) => m.label === b.textContent)?.sub);
      expect(b.getAttribute('aria-label')).toBe(b.textContent);
      const id = b.getAttribute('aria-describedby') ?? '';
      expect(h.querySelector(`#${id}`)?.textContent).toBe(b.dataset.sub);
    }
    expect(buttons.filter((b) => b.classList.contains('menuFeatured')).map((b) => b.textContent)).toEqual(['Online']);
  });

  it('clicking an entry navigates to its route', () => {
    const navigate = vi.fn();
    const { host: h } = mount({ load: () => newEmptyState(), navigate });
    h.querySelector<HTMLButtonElement>('li[data-route="settings"] button')?.click();
    h.querySelector<HTMLButtonElement>('li[data-route="tour"] button')?.click();
    expect(navigate.mock.calls).toEqual([['settings'], ['tour']]);
  });

  it('never shows the retired mode words', () => {
    const { host: h } = mount({ load: () => null, navigate: () => undefined });
    expect(h.textContent).not.toMatch(/classic|arcade|ruleset|capture/i);
  });

  it('Tab wraps inside the menu and never leaves to the BODY stop', () => {
    const { host: h, unmount } = mount({ load: () => null, navigate: () => undefined });
    const stops = [...h.querySelectorAll<HTMLElement>('li button, .menuPracticePointer a')];
    expect(stops).toHaveLength(6);
    stops[stops.length - 1]?.focus();
    expect(pressTab(false)).toBe(true);
    expect(document.activeElement).toBe(stops[0]);
    expect(pressTab(true)).toBe(true);
    expect(document.activeElement).toBe(stops[stops.length - 1]);
    stops[1]?.focus();
    expect(pressTab(false)).toBe(false);
    unmount();
    stops[stops.length - 1]?.focus();
    expect(pressTab(false)).toBe(false);
  });

  it('points a new player to Practice, below the five entries, without taking the first focus', async () => {
    const { host: h } = mount({ load: () => null, navigate: () => undefined });
    const line = h.querySelector('.menuPracticePointer');
    expect(line?.textContent).toBe('New here? Practice teaches the moves.');
    expect(line?.querySelector('a')?.getAttribute('href')).toBe('#tutorial');
    expect(line?.previousElementSibling?.className).toBe('mainMenuList');
    expect(h.querySelectorAll('li')).toHaveLength(5);
    await Promise.resolve();
    expect(document.activeElement?.textContent).toBe('World Tour');
  });

  it('shows no pointer once a lesson was finished or a fight was won', () => {
    for (const key of ['tte.tutorialDone', 'tte.practicePointerOff']) {
      window.localStorage.setItem(key, '1');
      const m = mount({ load: () => null, navigate: () => undefined });
      expect(m.host.querySelector('.menuPracticePointer')).toBeNull();
      m.unmount();
      m.host.remove();
      window.localStorage.clear();
    }
  });

  it('drops the pointer for good when the save already holds a World Tour clear', async () => {
    const { host: h } = mount({ load: () => ({ ...newEmptyState(), tourClears: 1 }), navigate: () => undefined });
    await vi.waitFor(() => {
      expect(h.querySelector('.menuPracticePointer')).toBeNull();
    });
    expect(window.localStorage.getItem('tte.practicePointerOff')).toBe('1');
  });

  it('unmount removes the menu', () => {
    const m = mount({ load: () => null, navigate: () => undefined });
    m.unmount();
    expect(m.host.querySelector('.menuPage')).toBeNull();
  });

  it('logs a warning when the showcase chunk fails to mount and the menu still renders', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const mod = await import('./menu-showcase');
    const boom = new Error('showcase boom');
    const spy = vi.spyOn(mod, 'mountShowcase').mockImplementation(() => {
      throw boom;
    });
    try {
      const { host: h } = mount({ load: () => null, navigate: () => undefined });
      expect(h.querySelectorAll('li button')).toHaveLength(5);
      await vi.waitFor(() => {
        expect(warn).toHaveBeenCalledWith('menu showcase failed to load', boom);
      });
    } finally {
      spy.mockRestore();
      warn.mockRestore();
    }
  });
});
