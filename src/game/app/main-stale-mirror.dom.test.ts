// @vitest-environment happy-dom
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A full localStorage keeps the mirror behind (IndexedDB holds the truth): the start-up catches up with the store.

const h = vi.hoisted((): { stored: unknown } => ({ stored: undefined }));
vi.mock('@ui/router', async (orig) => ({ ...(await orig<typeof import('@ui/router')>()), startRouter: vi.fn() }));
vi.mock('@ui/styles/main.css', () => ({}));
vi.mock('../platform/storage/create-save-store', () => ({
  createSaveStore: () => ({ load: () => Promise.resolve({ ok: true, value: h.stored }) }),
}));
vi.mock('../platform/storage/replay-store', () => ({ createReplayStore: () => ({}) }));
vi.mock('@ui/tester/install', () => ({ installTesterUi: vi.fn(), requestOpenTesterPanel: vi.fn() }));
vi.mock('../platform/test-hook', () => ({ installTestHook: vi.fn() }));
vi.mock('./notice-banner', () => ({ mountNoticeBanner: vi.fn() }));
vi.mock('./flow', () => ({
  AppFlow: class {
    screens(): Record<string, unknown> {
      return {};
    }
  },
}));

const SAVE_KEY = 'Taming the Elements';
const withDash = (key: string, savedAt: number): SaveV2 => ({ ...newEmptyState(), savedAt, keyBindings: { dash: [key] } });

async function boot(): Promise<typeof import('../platform/input/bindings')> {
  vi.resetModules();
  const app = document.createElement('div');
  app.id = 'app';
  document.body.replaceChildren(app);
  await import('./main');
  for (let i = 0; i < 20; i++) await Promise.resolve();
  return import('../platform/input/bindings');
}

beforeEach(() => {
  window.localStorage.clear();
  window.location.hash = '';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('a mirror behind the save at start-up', () => {
  it('applies the newer keys from the store', async () => {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(withDash('KeyG', 1)));
    h.stored = withDash('KeyH', 2);
    expect((await boot()).getBindings().dash[0]).toBe('KeyH');
  });

  it('keeps the mirror when the store is not newer', async () => {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(withDash('KeyG', 2)));
    h.stored = withDash('KeyH', 2);
    expect((await boot()).getBindings().dash[0]).toBe('KeyG');
  });
});
