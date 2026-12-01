// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import type { SaveStore } from '../../game/platform/storage/save-store';
import { setSavedPrefs } from '../../game/platform/a11y/prefs';
import { settingsScreen } from './settings';
import type { Screen } from './screen';

// Moved from the a11y-features e2e ("follows the OS by default", "leaving the box as the OS default stores nothing"):
// the Settings checkboxes start from the OS preference, and only a choice that differs from the OS is stored.
function fakeStore(initial: SaveV2 = newEmptyState()): SaveStore & { saved: SaveV2[] } {
  const saved: SaveV2[] = [];
  return {
    saved,
    load: () => Promise.resolve({ ok: true as const, value: initial }),
    save: (st) => {
      saved.push(st);
      return Promise.resolve({ ok: true as const, value: st });
    },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true as const, value: '{}' }),
    importJson: () => Promise.reject(new Error('unused')),
  };
}
const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

const realMatchMedia = window.matchMedia.bind(window);
function setOs(os: { motion: boolean; contrast: boolean }): void {
  window.matchMedia = ((q: string) => ({
    matches: q.includes('prefers-reduced-motion') ? os.motion : q.includes('prefers-contrast') ? os.contrast : false,
  })) as unknown as typeof window.matchMedia;
}

let screen: Screen | undefined;
let root: HTMLElement;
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
  document.body.replaceChildren();
});

async function mount(store: SaveStore): Promise<void> {
  screen = settingsScreen(store);
  screen.mount(root);
  await flush();
}
const box = (name: string): HTMLInputElement => root.querySelector<HTMLInputElement>(`input[name=${name}]`) as HTMLInputElement;
const submit = async (): Promise<void> => {
  (root.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  await flush();
};

describe('Settings accessibility boxes follow the OS (DOM)', () => {
  it('both boxes start ticked when the OS asks for reduced motion and more contrast', async () => {
    setOs({ motion: true, contrast: true });
    await mount(fakeStore());
    expect(box('reduceMotion').checked).toBe(true);
    expect(box('highContrast').checked).toBe(true);
  });

  it('both boxes start clear without an OS preference', async () => {
    setOs({ motion: false, contrast: false });
    await mount(fakeStore());
    expect(box('reduceMotion').checked).toBe(false);
    expect(box('highContrast').checked).toBe(false);
  });

  it('leaving the boxes as the OS default stores nothing', async () => {
    setOs({ motion: true, contrast: true });
    const store = fakeStore();
    await mount(store);
    await submit();
    expect(store.saved).toHaveLength(1);
    expect('reduceMotion' in (store.saved[0] ?? {})).toBe(false);
    expect('highContrast' in (store.saved[0] ?? {})).toBe(false);
  });

  it('switching Reduce motion off against an OS preference stores an explicit false', async () => {
    setOs({ motion: true, contrast: false });
    const store = fakeStore();
    await mount(store);
    box('reduceMotion').checked = false;
    await submit();
    expect(store.saved[0]).toMatchObject({ reduceMotion: false });
  });

  it('switching High contrast off against an OS preference stores an explicit false', async () => {
    setOs({ motion: false, contrast: true });
    const store = fakeStore();
    await mount(store);
    box('highContrast').checked = false;
    await submit();
    expect(store.saved[0]).toMatchObject({ highContrast: false });
    expect('reduceMotion' in (store.saved[0] ?? {})).toBe(false);
  });

  it('a saved opt-out shows the box clear even while the OS asks for reduced motion', async () => {
    setOs({ motion: true, contrast: false });
    await mount(fakeStore({ ...newEmptyState(), reduceMotion: false }));
    expect(box('reduceMotion').checked).toBe(false);
  });
});
