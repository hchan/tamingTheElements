// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A reload right after a key change must keep it (ideas/done/settings-leftovers-1224.md). The save store is async
// (IndexedDB) and boot reads its localStorage mirror, so "the page went away first" is a store whose save never resolves.

vi.mock('@ui/router', async (orig) => ({ ...(await orig<typeof import('@ui/router')>()), startRouter: vi.fn() }));
vi.mock('@ui/styles/main.css', () => ({}));
vi.mock('../platform/storage/create-save-store', async () => {
  const { createLocalSaveStore } = await import('../platform/storage/local-save-store');
  return { createSaveStore: () => createLocalSaveStore(window.localStorage, () => 1) };
});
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
const PENDING_KEY = 'tte.pendingKeyBindings';

const flush = async (): Promise<void> => {
  for (let i = 0; i < 50; i++) await Promise.resolve();
};

const press = (id: string, code?: string): void => {
  (document.getElementById(id) as HTMLElement).click();
  if (code !== undefined) window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
};

const stored = (): Record<string, string[]> | undefined =>
  (JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? '{}') as { keyBindings?: Record<string, string[]> }).keyBindings;

type Outcome = 'never' | 'ok' | 'fail';

/** One page: the Key Bindings screen over a store whose save finishes as `outcome` says. */
async function keyBindingsPage(outcome: Outcome): Promise<void> {
  const { createLocalSaveStore } = await import('../platform/storage/local-save-store');
  const { keyBindingsScreen } = await import('@ui/screens/key-bindings');
  const real = createLocalSaveStore(window.localStorage, () => 1);
  const save: typeof real.save =
    outcome === 'ok' ? (s) => real.save(s)
    :outcome === 'fail' ? () => Promise.resolve({ ok: false, error: { kind: 'storage', message: 'full' } })
    : () => new Promise(() => undefined);
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  keyBindingsScreen({ ...real, save }).mount(root);
}

/** A fresh page load: new modules (so default bindings in memory), same localStorage. */
async function reload(): Promise<typeof import('../platform/input/bindings')> {
  vi.resetModules();
  const app = document.createElement('div');
  app.id = 'app';
  document.body.replaceChildren(app);
  await import('./main');
  await flush();
  return import('../platform/input/bindings');
}

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  window.location.hash = '';
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('a reload right after a key change', () => {
  it('keeps a rebind whose save had not finished, and writes it to the save', async () => {
    await keyBindingsPage('never');
    press('bind-dash-0', 'KeyG');
    const bindings = await reload();
    expect(bindings.getBindings().dash[0]).toBe('KeyG');
    expect(stored()?.['dash']?.[0]).toBe('KeyG');
    expect(window.localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('keeps a reset whose save had not finished', async () => {
    await keyBindingsPage('ok');
    press('bind-dash-0', 'KeyG');
    await flush();
    await keyBindingsPage('never');
    press('resetBindings');
    const bindings = await reload();
    expect(bindings.getBindings()).toEqual(bindings.DEFAULT_BINDINGS);
    expect(stored()).toBeUndefined();
  });

  it('leaves nothing pending once a save has finished', async () => {
    await keyBindingsPage('ok');
    press('bind-dash-0', 'KeyG');
    await flush();
    expect(window.localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('drops the change on reload when the save failed, as the screen said it would', async () => {
    await keyBindingsPage('fail');
    press('bind-dash-0', 'KeyG');
    await flush();
    expect(document.body.textContent).toContain('it applies this session only');
    const bindings = await reload();
    expect(bindings.getBindings().dash).toEqual(bindings.DEFAULT_BINDINGS.dash);
  });

  it('notes nothing in tester mode, whose progress is thrown away on reload', async () => {
    const { tester } = await import('../platform/tester/session');
    tester.enable();
    await keyBindingsPage('never');
    press('bind-dash-0', 'KeyG');
    expect(window.localStorage.getItem(PENDING_KEY)).toBeNull();
    tester.disable();
  });
});
