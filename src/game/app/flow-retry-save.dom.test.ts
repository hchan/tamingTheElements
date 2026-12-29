// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame, seedSfc32, type SaveV2 } from '@core/menu-index';
import type { ArenaLaunch } from '../scenes/launch';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage, type Result, type SaveStore } from '../platform/storage/save-store';
import { clock, createRigs, fakeGame, flush, launchOf as launchOfKit, started as startedKit, uiFor, WIN } from './flow-kit';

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
    await flush();
    expect(t.calls()).toBe(1);
    expect(btn?.disabled).toBe(true);
    expect(btn?.getAttribute('aria-busy')).toBe('true');
  });

  it('moves focus off the removed button when the save succeeds', async () => {
    const t = await unsavedPage();
    const btn = t.page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`);
    btn?.focus();
    btn?.click();
    await flush();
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
    await flush();
    t.settle({ ok: false, error: { kind: 'storage', message: 'still full' } });
    await flush();
    expect(btn?.disabled).toBe(false);
    expect(btn?.hasAttribute('aria-busy')).toBe(false);
    expect(document.activeElement).toBe(btn);
  });
});

/** A match won while saves fail, with the store working again afterwards. `end` can add a capture. */
async function lostWin(end = WIN) {
  const real = createLocalSaveStore(createMemoryStorage(), clock);
  const fail = { save: false, load: false };
  const broken = (message: string): Promise<Result<SaveV2>> => Promise.resolve({ ok: false, error: { kind: 'storage', message } });
  const store: SaveStore = {
    ...real,
    load: () => (fail.load ? broken('unreadable') : real.load()),
    save: (s) => (fail.save ? broken('disk full') : real.save(s)),
  };
  const r = await pendingRig({}, { store });
  await real.save(r.save);
  m.createGame.mockReturnValue(fakeGame());
  const battle = r.screens.loading(null);
  battle.mount(r.host);
  await startedKit(m);
  fail.save = true;
  launchOfKit(m).onEnd?.(end);
  await flush();
  fail.save = false;
  battle.unmount();
  const stored = async (): Promise<SaveV2> => {
    const res = await real.load();
    if (!res.ok) throw new Error('no save');
    return res.value;
  };
  const retry = async (): Promise<HTMLElement> => {
    const page = document.createElement('div');
    document.body.append(page);
    r.screens.victory(null).mount(page);
    page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`)?.click();
    await flush();
    return page;
  };
  return { r, fail, stored, retry };
}

describe('Retry saving after something else was saved', () => {
  it('keeps a Settings change made in between, and still saves the match', async () => {
    const t = await lostWin({ ...WIN, capturedIndices: [0] });
    const settings = t.r.screens.settings(null);
    const page = document.createElement('div');
    document.body.append(page);
    settings.mount(page);
    await flush();
    const size = page.querySelector<HTMLInputElement>('input[name="displaySettings"]:not(:checked)');
    if (!size) throw new Error('no other size to pick');
    size.checked = true;
    page.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    await flush();
    settings.unmount();
    expect((await t.stored()).displaySettings).toBe(Number(size.value));

    const results = await t.retry();

    const after = await t.stored();
    expect(after.displaySettings).toBe(Number(size.value));
    expect(after.garrison[0]?.experience).toBeGreaterThan(t.r.save.garrison[0]?.experience ?? Infinity);
    expect(after.garrison).toHaveLength(t.r.save.garrison.length + 1);
    expect(results.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();
  });

  it('writes nothing and says why when the save cannot be read', async () => {
    const t = await lostWin();
    const before = await t.stored();
    t.fail.load = true;

    const results = await t.retry();

    expect(results.querySelector('[role="alert"]')?.textContent).toContain('unreadable');
    expect(results.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`)?.disabled).toBe(false);
    expect(await t.stored()).toEqual(before);
  });
});

describe('A fight played before the last one was saved', () => {
  /** The next fight of the same rig, won with writes working again. */
  async function fightAgain(t: Awaited<ReturnType<typeof lostWin>>, save: SaveV2 = t.r.save): Promise<void> {
    (t.r.flow as unknown as { ctx: { state: { pending: unknown } } }).ctx.state.pending = { ui: uiFor(save), seed: 9 };
    const battle = t.r.screens.loading(null);
    battle.mount(t.r.host);
    await vi.waitFor(() => { expect(m.createGame).toHaveBeenCalledTimes(2); });
    (m.createGame.mock.calls[1]?.[1] as ArenaLaunch).onEnd?.(WIN);
    await flush();
    battle.unmount();
  }
  const newSave = (): SaveV2 => newGame(seedSfc32(2, 'meta'), { now: () => clock() + 1 });

  it('is saved with the next one, its Snag and XP with it', async () => {
    const t = await lostWin({ ...WIN, capturedIndices: [0] });
    await fightAgain(t);
    const after = await t.stored();
    expect(after.garrison).toHaveLength(t.r.save.garrison.length + 1);
    // Chapter 1 gives 1 XP a win: two wins.
    expect(after.garrison[0]?.experience).toBe((t.r.save.garrison[0]?.experience ?? 0) + 2);
  });

  it('is left out of a new game started in between', async () => {
    const t = await lostWin({ ...WIN, capturedIndices: [0] });
    const fresh = newSave();
    await t.r.store.save(fresh);
    await fightAgain(t, fresh);
    const after = await t.stored();
    expect(after.garrison).toHaveLength(1);
    expect(after.garrison[0]?.experience).toBe(2);
  });

  it('is not added to a new game by Retry either', async () => {
    const t = await lostWin({ ...WIN, capturedIndices: [0] });
    const fresh = newSave();
    await t.r.store.save(fresh);
    await t.retry();
    expect((await t.stored()).garrison).toEqual(fresh.garrison);
  });
});
