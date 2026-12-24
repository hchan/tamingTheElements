// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SaveV2 } from '@core/menu-index';
import { getPrefs, setSavedPrefs } from '../../game/platform/a11y/prefs';
import { settingsScreen } from './settings';
import { applyA11y } from './settings-sections';
import type { Screen } from './screen';
import { fakeStore, flush } from './settings-kit';

// Moved from the a11y-features e2e (reduce motion and high contrast: default from the OS, switched in Settings, saved, kept after a reload):
// Save writes the data-reduce-motion / data-high-contrast attributes on <html> at once, and a fresh start from the stored save restores them.

const realMatchMedia = window.matchMedia.bind(window);
function setOs(os: { motion: boolean; contrast: boolean }): void {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('prefers-reduced-motion') ? os.motion : q.includes('prefers-contrast') ? os.contrast : false,
  })) as unknown as typeof window.matchMedia;
}

let screen: Screen | undefined;
let root: HTMLElement;
const html = document.documentElement;
beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  window.matchMedia = realMatchMedia;
  setSavedPrefs({});
  delete html.dataset['reduceMotion'];
  delete html.dataset['highContrast'];
  document.body.replaceChildren();
});

async function mount(save: SaveV2 | undefined): Promise<ReturnType<typeof fakeStore>> {
  const store = fakeStore(save);
  screen = settingsScreen(store);
  screen.mount(root);
  await flush();
  return store;
}
const box = (name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`input[name=${name}]`) as HTMLInputElement;
const save = async (): Promise<void> => {
  (root.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  await flush();
};
/** A page reload: the app start applies the stored save, then Settings is opened again from it. */
async function reload(stored: SaveV2): Promise<void> {
  screen?.unmount();
  document.body.replaceChildren();
  root = document.createElement('div');
  document.body.append(root);
  applyA11y(stored);
  await mount(stored);
}

describe('Reduce motion with an OS preference to reduce', () => {
  it('can be switched off, is applied to the page, stored in the save, and kept after a reload', async () => {
    setOs({ motion: true, contrast: false });
    applyA11y({} as SaveV2);
    expect(html.dataset['reduceMotion']).toBe('true');
    const store = await mount(undefined);
    expect(box('reduceMotion').checked).toBe(true);
    box('reduceMotion').checked = false;
    await save();
    expect(html.dataset['reduceMotion']).toBe('false');
    expect(store.saved[0]).toMatchObject({ reduceMotion: false });
    await reload(store.saved[0] as SaveV2);
    expect(html.dataset['reduceMotion']).toBe('false');
    expect(getPrefs().reduceMotion).toBe(false);
    expect(box('reduceMotion').checked).toBe(false);
  });
});

describe('Reduce motion without an OS preference', () => {
  it('is off by default; Settings turns it on, the save keeps it, and a reload shows it', async () => {
    setOs({ motion: false, contrast: false });
    applyA11y({} as SaveV2);
    expect(html.dataset['reduceMotion']).toBe('false');
    const store = await mount(undefined);
    box('reduceMotion').checked = true;
    await save();
    expect(html.dataset['reduceMotion']).toBe('true');
    expect(store.saved[0]).toMatchObject({ reduceMotion: true });
    await reload(store.saved[0] as SaveV2);
    expect(html.dataset['reduceMotion']).toBe('true');
    expect(box('reduceMotion').checked).toBe(true);
  });
});

describe('High contrast with prefers-contrast: more', () => {
  it('follows the OS by default and can be switched off and saved', async () => {
    setOs({ motion: false, contrast: true });
    applyA11y({} as SaveV2);
    expect(html.dataset['highContrast']).toBe('true');
    const store = await mount(undefined);
    box('highContrast').checked = false;
    await save();
    expect(html.dataset['highContrast']).toBe('false');
    expect(store.saved[0]).toMatchObject({ highContrast: false });
  });

  it('without the OS preference, ticking it in Settings sets the attribute (the axe "settings (high contrast)" journey)', async () => {
    setOs({ motion: false, contrast: false });
    const store = await mount(undefined);
    box('highContrast').checked = true;
    await save();
    expect(html.dataset['highContrast']).toBe('true');
    expect(store.saved[0]).toMatchObject({ highContrast: true });
  });
});
