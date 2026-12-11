import { afterEach, beforeEach } from 'vitest';
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import type { Result, SaveStore } from '../../game/platform/storage/save-store';
import { setSavedPrefs } from '../../game/platform/a11y/prefs';
import { settingsScreen } from './settings';
import type { Screen } from './screen';

export interface FakeStore extends SaveStore {
  saved: SaveV2[];
  loadResult: Result<SaveV2>;
  saveResult: Result<SaveV2> | null;
  loads: number;
}

export function fakeStore(initial: SaveV2 = newEmptyState()): FakeStore {
  const s: FakeStore = {
    saved: [],
    loads: 0,
    loadResult: { ok: true, value: initial },
    saveResult: null,
    load: () => {
      s.loads += 1;
      return Promise.resolve(s.loadResult);
    },
    save: (st) => {
      s.saved.push(st);
      return Promise.resolve(s.saveResult ?? { ok: true as const, value: st });
    },
    clear: () => Promise.resolve(),
    exportJson: () => Promise.resolve({ ok: true as const, value: '{}' }),
    importJson: () => Promise.reject(new Error('unused')),
  };
  return s;
}

export const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

export interface SettingsHarness {
  readonly root: HTMLElement;
  mountWith(store: FakeStore): Promise<void>;
  /** Mounts without waiting for the load to resolve. */
  mountNow(store: FakeStore): void;
  unmount(): void;
  radios(name: string): HTMLInputElement[];
  checked(name: string): string | undefined;
  form(): HTMLFormElement;
  submit(): Promise<void>;
  /** Dispatches submit without waiting. */
  submitNow(): void;
}

/** Registers the per-test setup/teardown and returns the shared DOM helpers for the settings screen. */
export function useSettingsHarness(): SettingsHarness {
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
    setSavedPrefs({});
    document.body.replaceChildren();
    document.documentElement.removeAttribute('style');
  });
  const h: SettingsHarness = {
    get root() {
      return root;
    },
    mountNow(store) {
      screen = settingsScreen(store);
      screen.mount(root);
    },
    async mountWith(store) {
      h.mountNow(store);
      await flush();
    },
    unmount() {
      screen?.unmount();
    },
    radios: (name) => [
      ...root.querySelectorAll<HTMLInputElement>(`input[type=radio][name=${name}]`),
    ],
    checked: (name) => h.radios(name).find((r) => r.checked)?.value,
    form: () => root.querySelector('form') as HTMLFormElement,
    submitNow() {
      h.form().dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    },
    async submit() {
      h.submitNow();
      await flush();
    },
  };
  return h;
}
