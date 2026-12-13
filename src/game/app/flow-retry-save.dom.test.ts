// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveV2 } from '@core/menu-index';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage, type Result, type SaveStore } from '../platform/storage/save-store';
import { clock, createRigs, fakeGame, flush, launchOf as launchOfKit, started as startedKit, WIN } from './flow-kit';

const m = vi.hoisted(() => ({
  webgl: true,
  createGame: vi.fn(),
  persistence: vi.fn(),
  download: vi.fn((): Promise<void> => Promise.resolve()),
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => m.webgl }));
vi.mock('../boot/phaser-config', () => ({ createGame: m.createGame }));
vi.mock('../platform/storage/idb-save-store', () => ({ requestPersistence: m.persistence }));
vi.mock('./download', () => ({ downloadReplay: m.download }));
vi.mock('../platform/record-setting', () => ({ getRecordSetting: () => false }));

const { AppFlow, RETRY_SAVE_ID } = await import('./flow');
const { pendingRig } = createRigs(AppFlow);

beforeAll(async () => {
  await Promise.all([import('@core/lazy-index'), import('../replay/playtest-recorder'), import('../boot/phaser-config')]);
});
beforeEach(() => {
  m.webgl = true;
  m.createGame.mockReset();
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** Plays a match whose first save fails, then returns the mounted results page and a controllable store. */
async function unsavedPage(): Promise<{ page: HTMLElement; calls: () => number; settle: (r: Result<SaveV2>) => void }> {
  const real = createLocalSaveStore(createMemoryStorage(), clock);
  let failing = false;
  let calls = 0;
  let resolve: (r: Result<SaveV2>) => void = () => undefined;
  let deferred = false;
  const store: SaveStore = {
    ...real,
    save: (s) => {
      if (failing) return Promise.resolve({ ok: false, error: { kind: 'storage', message: 'disk full' } } as Result<SaveV2>);
      if (deferred) {
        calls += 1;
        return new Promise<Result<SaveV2>>((res) => { resolve = res; });
      }
      return real.save(s);
    },
  };
  const r = await pendingRig({}, { store });
  await real.save(r.save);
  m.createGame.mockReturnValue(fakeGame());
  r.screens.loading(null).mount(r.host);
  await startedKit(m);
  failing = true;
  launchOfKit(m).onEnd?.(WIN);
  await flush();
  failing = false;
  deferred = true;
  const page = document.createElement('div');
  document.body.append(page);
  r.screens.victory(null).mount(page);
  return { page, calls: () => calls, settle: (res) => { deferred = false; resolve(res); } };
}

describe('Retry saving button', () => {
  it('ignores a second click while the save is in flight', async () => {
    const t = await unsavedPage();
    const btn = t.page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`);
    btn?.click();
    btn?.click();
    expect(t.calls()).toBe(1);
    expect(btn?.disabled).toBe(true);
    expect(btn?.getAttribute('aria-busy')).toBe('true');
  });

  it('moves focus off the removed button when the save succeeds', async () => {
    const t = await unsavedPage();
    const btn = t.page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`);
    btn?.focus();
    btn?.click();
    t.settle({ ok: true, value: {} as SaveV2 });
    await flush();
    expect(t.page.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();
    expect(document.activeElement).not.toBe(document.body);
    expect(t.page.contains(document.activeElement)).toBe(true);
  });

  it('re-enables and refocuses Retry when the save fails', async () => {
    const t = await unsavedPage();
    const btn = t.page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`);
    btn?.click();
    t.settle({ ok: false, error: { kind: 'storage', message: 'still full' } });
    await flush();
    expect(btn?.disabled).toBe(false);
    expect(btn?.hasAttribute('aria-busy')).toBe(false);
    expect(document.activeElement).toBe(btn);
  });
});
