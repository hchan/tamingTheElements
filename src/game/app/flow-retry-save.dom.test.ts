// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { newGame, seedSfc32, type SaveV2 } from '@core/menu-index';
import type { ArenaLaunch } from '../scenes/launch';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage, type Result, type SaveStore } from '../platform/storage/save-store';
import { createTesterStore, TesterSession } from '../platform/tester/session';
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
vi.mock('../platform/record-setting', () => ({ RECORD_KEY: 'record', getRecordSetting: () => false }));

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

describe('presses still coming after Retry saving', () => {
  it('do not leave the results screen', async () => {
    let now = 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const t = await unsavedPage();
    const btn = t.page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`);
    btn?.focus();
    btn?.click();
    await flush();
    t.settle({ ok: true, value: {} as SaveV2 });
    await flush();
    const link = document.activeElement as HTMLAnchorElement;
    expect(link.matches('a.menuButton')).toBe(true);
    const press = (key: string): boolean => link.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    for (const key of ['Enter', ' ', 'Enter']) {
      now += 200;
      expect(press(key)).toBe(false);
    }
    now += 600;
    expect(press('Enter')).toBe(true);
  });
});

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

/**
 * A match won while saves fail, with the store working again afterwards. `end` can add a capture. The store follows a
 * tester session (off) as the app's does.
 */
async function lostWin(end = WIN) {
  const mem = createMemoryStorage();
  const real = createLocalSaveStore(mem, clock);
  const fail = { save: false, load: false };
  /** `next` holds the next save until `answer`: only its `reply` (already written), or the `write` itself. */
  const hold: { next?: 'reply' | 'write' | undefined; answer: (ok?: boolean) => Promise<void> } = { answer: () => Promise.resolve() };
  const broken = (message: string): Promise<Result<SaveV2>> => Promise.resolve({ ok: false, error: { kind: 'storage', message } });
  const flaky: SaveStore = {
    ...real,
    load: () => (fail.load ? broken('unreadable') : real.load()),
    save: (s, rebase) => {
      if (fail.save) return broken('disk full');
      const mode = hold.next;
      hold.next = undefined;
      if (!mode) return real.save(s, rebase);
      const written = mode === 'reply' ? real.save(s, rebase) : undefined;
      return new Promise((resolve) => {
        hold.answer = async (ok = true) => {
          resolve(await (ok ? (written ?? real.save(s, rebase)) : broken('still full')));
          await flush();
        };
      });
    },
  };
  const session = new TesterSession(undefined, mem);
  const store = createTesterStore(flaky, session, clock);
  const r = await pendingRig({}, { store, tester: session });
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
  const read = async (from: SaveStore): Promise<SaveV2> => {
    const res = await from.load();
    if (!res.ok) throw new Error('no save');
    return res.value;
  };
  /** The real save, and whichever slot the game is using. */
  const stored = (): Promise<SaveV2> => read(real);
  const active = (): Promise<SaveV2> => read(store);
  const results = (): HTMLElement => {
    const page = document.createElement('div');
    document.body.append(page);
    r.screens.victory(null).mount(page);
    return page;
  };
  const press = async (page: HTMLElement): Promise<void> => {
    page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`)?.click();
    await flush();
  };
  const retry = async (): Promise<HTMLElement> => {
    const page = results();
    await press(page);
    return page;
  };
  return { r, session, fail, hold, stored, active, results, press, retry };
}
type Lost = Awaited<ReturnType<typeof lostWin>>;

/** The next fight of the same rig, won. */
async function fightAgain(t: Lost, save: SaveV2 = t.r.save): Promise<void> {
  (t.r.flow as unknown as { ctx: { state: { pending: unknown } } }).ctx.state.pending = { ui: uiFor(save), seed: 9 };
  const battle = t.r.screens.loading(null);
  const before = m.createGame.mock.calls.length;
  battle.mount(t.r.host);
  await vi.waitFor(() => { expect(m.createGame).toHaveBeenCalledTimes(before + 1); });
  (m.createGame.mock.calls[before]?.[1] as ArenaLaunch).onEnd?.(WIN);
  await flush();
  battle.unmount();
}
const newSave = (): SaveV2 => newGame(seedSfc32(2, 'meta'), { now: () => clock() + 1 });
const xpOf = (save: SaveV2): number => save.garrison[0]?.experience ?? Number.NaN;
const SNAG_WIN = { ...WIN, capturedIndices: [0] };

describe('Retry saving after something else was saved', () => {
  it('keeps a Settings change made in between, and still saves the match', async () => {
    const t = await lostWin(SNAG_WIN);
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
    expect(xpOf(after)).toBeGreaterThan(xpOf(t.r.save));
    expect(after.garrison).toHaveLength(t.r.save.garrison.length + 1);
    expect(results.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();
  });

  it('writes nothing and says why when the save cannot be read', async () => {
    const t = await lostWin();
    const before = await t.stored();
    t.fail.load = true;

    const results = await t.retry();

    expect(results.querySelector('[role="alert"]')?.textContent).toContain('Could not access storage.');
    expect(results.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`)?.disabled).toBe(false);
    expect(await t.stored()).toEqual(before);
  });
});

describe('A fight played before the last one was saved', () => {
  it('is saved with the next one, its Snag and XP with it', async () => {
    const t = await lostWin(SNAG_WIN);
    await fightAgain(t);
    const after = await t.stored();
    expect(after.garrison).toHaveLength(t.r.save.garrison.length + 1);
    // Chapter 1 gives 1 XP a win: two wins.
    expect(xpOf(after)).toBe(xpOf(t.r.save) + 2);
  });

  it('is left out of a new game started in between', async () => {
    const t = await lostWin(SNAG_WIN);
    const fresh = newSave();
    await t.r.store.save(fresh);
    await fightAgain(t, fresh);
    const after = await t.stored();
    expect(after.garrison).toHaveLength(1);
    expect(xpOf(after)).toBe(2);
  });
});

describe('A Retry still unanswered when the next fight ends', () => {
  it('saves the earlier fight once', async () => {
    const t = await lostWin(SNAG_WIN);
    t.hold.next = 'reply';
    await t.retry();
    await fightAgain(t);
    await t.hold.answer();

    const after = await t.stored();
    expect(after.garrison).toHaveLength(t.r.save.garrison.length + 1);
    expect(new Set(after.garrison.map((g) => g.id)).size).toBe(after.garrison.length);
    expect(xpOf(after)).toBe(xpOf(t.r.save) + 2);
  });

  it('keeps the newer fight owed when its late answer says saved', async () => {
    const t = await lostWin(SNAG_WIN);
    t.hold.next = 'reply';
    await t.retry();
    t.fail.save = true;
    await fightAgain(t);
    t.fail.save = false;
    await t.hold.answer();

    await t.retry();

    expect(xpOf(await t.stored())).toBe(xpOf(t.r.save) + 2);
  });

  it('holds up nothing when it never answers, and the results say it is not saved yet', async () => {
    const t = await lostWin(SNAG_WIN);
    t.hold.next = 'write';
    await t.retry();
    await fightAgain(t);

    expect(t.r.navigate).toHaveBeenLastCalledWith('victory');
    expect(xpOf(await t.stored())).toBe(xpOf(t.r.save) + 1);
    const page = t.results();
    expect(page.textContent).toContain('An earlier fight is still being saved.');
    expect(page.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();

    await t.hold.answer();

    expect(page.textContent).not.toContain('still being saved');
    const after = await t.stored();
    expect(after.garrison).toHaveLength(t.r.save.garrison.length + 1);
    expect(xpOf(after)).toBe(xpOf(t.r.save) + 2);
  });

  it('leaves the earlier fight owed when it fails in the end', async () => {
    const t = await lostWin(SNAG_WIN);
    t.hold.next = 'write';
    await t.retry();
    await fightAgain(t);
    const page = t.results();

    await t.hold.answer(false);
    expect(page.textContent).toContain('An earlier fight is still not saved.');
    await t.retry();

    const after = await t.stored();
    expect(after.garrison).toHaveLength(t.r.save.garrison.length + 1);
    expect(xpOf(after)).toBe(xpOf(t.r.save) + 2);
  });
});

describe('An unsaved fight and the tester slot', () => {
  it('is not written into the tester slot by the next fight', async () => {
    const t = await lostWin(SNAG_WIN);
    t.session.enable();
    await fightAgain(t);

    expect((await t.active()).garrison).toHaveLength(t.r.save.garrison.length);
    expect(xpOf(await t.active())).toBe(xpOf(t.r.save) + 1);
    expect((await t.stored()).garrison).toEqual(t.r.save.garrison);
    const page = t.results();
    expect(page.textContent).toContain('An earlier fight is not saved to your real save yet.');
    expect(page.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();

    t.session.disable();
    await fightAgain(t);

    const after = await t.stored();
    expect(after.garrison).toHaveLength(t.r.save.garrison.length + 1);
    expect(xpOf(after)).toBe(xpOf(t.r.save) + 2);
  });

  it('is not written there by a Retry pressed after tester mode went on', async () => {
    const t = await lostWin(SNAG_WIN);
    const page = t.results();
    t.session.enable();

    await t.press(page);

    expect((await t.active()).garrison).toHaveLength(t.r.save.garrison.length);
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Turn tester mode off');
    expect(page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`)?.disabled).toBe(false);

    t.session.disable();
    await t.press(page);
    expect((await t.stored()).garrison).toHaveLength(t.r.save.garrison.length + 1);
  });
});

describe('An unsaved fight and another game', () => {
  /** Starts a new game through its screen: says yes to the question, then lets the intro end. */
  async function startNewGame(t: Lost): Promise<void> {
    const screen = t.r.screens.newGame(null);
    const before = m.createGame.mock.calls.length;
    screen.mount(t.r.host);
    await vi.waitFor(() => { expect(document.querySelector('#askAction')).not.toBeNull(); });
    document.querySelector<HTMLButtonElement>('#askAction')?.click();
    await vi.waitFor(() => { expect(m.createGame).toHaveBeenCalledTimes(before + 1); });
    (m.createGame.mock.calls[before]?.[2] as { onEnd: () => void }).onEnd();
    await flush();
    screen.unmount();
  }

  it('is dropped by New game, so nothing offers to save it', async () => {
    const t = await lostWin(SNAG_WIN);
    await startNewGame(t);
    const page = t.results();
    expect(page.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it('is kept for the real save by a New game in tester mode', async () => {
    const t = await lostWin(SNAG_WIN);
    t.session.enable();
    await startNewGame(t);
    t.session.disable();

    await t.retry();

    expect((await t.stored()).garrison).toHaveLength(t.r.save.garrison.length + 1);
  });

  /** Retry after the stored save was replaced without the New game screen, as by an import. */
  async function retryOnto(replacement: (t: Lost) => SaveV2): Promise<void> {
    const t = await lostWin(SNAG_WIN);
    await t.r.store.save(replacement(t));
    const other = await t.stored();

    const page = await t.retry();

    expect(await t.stored()).toEqual(other);
    expect(page.querySelector('[role="alert"]')?.textContent).toBe('That fight was played on another save, so it was not added to this one.');
    expect(page.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();
  }

  it('is not added by Retry to another save, and the results say so', async () => {
    await retryOnto(() => newSave());
  });

  it('is not added to a game created at another time, though it has the same heroes', async () => {
    await retryOnto((t) => ({ ...t.r.save, createdTime: clock() + 1 }));
  });

  it('is not added to a game without the heroes that fought, though created at the same time', async () => {
    await retryOnto((t) => ({ ...t.r.save, garrison: t.r.save.garrison.map((g) => ({ ...g, id: `${g.id}-other` })) }));
  });
});
