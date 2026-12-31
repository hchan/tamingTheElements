// @vitest-environment happy-dom
import { newEmptyState, type SaveV2 } from '@core/menu-index';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A full localStorage keeps the mirror behind (IndexedDB holds the truth): the start-up catches up with the store.

const h = vi.hoisted((): { stored: unknown; error: unknown } => ({ stored: undefined, error: undefined }));
vi.mock('@ui/router', async (orig) => ({ ...(await orig<typeof import('@ui/router')>()), startRouter: vi.fn() }));
vi.mock('@ui/styles/main.css', () => ({}));
vi.mock('../platform/storage/create-save-store', () => ({
  createSaveStore: () => ({ load: () => Promise.resolve(h.error ? { ok: false, error: h.error } : { ok: true, value: h.stored }) }),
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
  h.error = undefined;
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

  it('applies the keys from the store when the device clock was moved back since the mirror was written', async () => {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(withDash('KeyG', 5)));
    h.stored = withDash('KeyH', 2);
    expect((await boot()).getBindings().dash[0]).toBe('KeyH');
  });

  it('keeps the mirror when the store holds the same save', async () => {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(withDash('KeyG', 2)));
    h.stored = withDash('KeyH', 2);
    expect((await boot()).getBindings().dash[0]).toBe('KeyG');
  });
});

/** Notices raised during start-up wait for the first listener (the banner is mocked away here). */
async function bootNotices(): Promise<string[]> {
  await boot();
  const { onNotice } = await import('../platform/storage/notices');
  const said: string[] = [];
  onNotice((message) => said.push(message))();
  return said;
}

describe('a save that cannot be read at start-up', () => {
  it.each(['corrupt', 'invalid'])('says so when it is %s, and where to go', async (kind) => {
    h.error = { kind, message: 'x', issues: [] };
    const said = await bootNotices();
    expect(said).toEqual([expect.stringContaining('Your save could not be read')]);
    expect(said[0]).toContain('Settings');
  });

  it.each(['storage', 'future-version'])('does not call a %s error a damaged save', async (kind) => {
    h.error = { kind, message: 'x', version: 9 };
    expect(await bootNotices()).toEqual([]);
  });
});
