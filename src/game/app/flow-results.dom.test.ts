// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveV2 } from '@core/menu-index';
import type { UiFlags } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage, type Result, type SaveStore } from '../platform/storage/save-store';
import type { ArenaLaunch } from '../scenes/launch';
import { FORBIDDEN_WORDS_RE } from '@ui/forbidden-words-testkit';
import { DOWNLOAD_REPLAY_ID } from '@ui/screens/arcade-versus-results';
import { WIN_QUOTE_CLASS } from '@ui/screens/results';
import { LOSS_QUOTES } from '@ui/screens/win-quotes';
import { clock, createRigs, fakeGame, flush, freshSave, launchOf as launchOfKit, newSession, started as startedKit, uiFor, WIN, type Over, type Rig } from './flow-kit';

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

const { AppFlow, enemyAgent, RETRY_SAVE_ID, toCoreSetup } = await import('./flow');
const { rig, pendingRig } = createRigs(AppFlow);
const started = (): Promise<void> => startedKit(m);
const launchOf = (): ArenaLaunch => launchOfKit(m);

// flow.ts lazy-loads these chunks with import(). The first import transforms the module in real time (slow under CPU
// load), and flush() only yields a fixed number of macrotasks. Warm the module cache once so later imports resolve
// as microtasks and flush() is enough regardless of load.
beforeAll(async () => {
  await Promise.all([
    import('@core/lazy-index'),
    import('../replay/playtest-recorder'),
    import('../boot/phaser-config'),
  ]);
});

beforeEach(() => {
  m.webgl = true;
  m.createGame.mockReset();
  m.persistence.mockReset();
  m.download.mockReset();
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});


describe('results screen', () => {
  async function played(flags: Partial<UiFlags> = {}, winner = 0, over: Over = {}): Promise<Rig> {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig(flags, over);
    r.screens.loading(null).mount(r.host);
    await started();
    launchOf().onEnd?.({ ...WIN, winner });
    await flush();
    return r;
  }

  it('redirects to main when there is no result', async () => {
    const r = await rig();
    const s = r.screens.victory(null);
    s.mount(r.host);
    expect(r.navigate).toHaveBeenCalledWith('main');
    s.unmount();
  });

  it('shows victory with xp and the navigation links', async () => {
    const r = await played();
    const page = document.createElement('div');
    const s = r.screens.victory(null);
    s.mount(page);
    expect(page.textContent).toContain('Victory!');
    expect(page.textContent).toContain('XP');
    expect(page.querySelector(`.${WIN_QUOTE_CLASS}`)).not.toBeNull();
    expect(page.querySelectorAll('a.menuButton').length).toBe(3);
    expect(page.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();
    expect(page.querySelector(`#${DOWNLOAD_REPLAY_ID}`)).toBeNull();
    s.unmount();
    expect(page.querySelector('.menuPage')).toBeNull();
  });

  it('centres the whole page and draws its three links as filled buttons, not text links', async () => {
    const r = await played();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    const links = [...page.querySelectorAll<HTMLAnchorElement>('.careerResult .careerResultLinks > a')];
    expect(links.map((a) => [a.textContent, a.getAttribute('href'), a.className, a.style.display])).toEqual([
      ['Current Objectives', '#currentObjectives', 'menuButton', ''],
      ['Garrison', '#garrison', 'menuButton', ''],
      ['Main Menu', '#main', 'menuButton', ''],
    ]);
    // A string variable keeps `node:fs` out of the app tsconfig, which has no Node types.
    const fsSpecifier: string = 'node:fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsSpecifier)) as { readFileSync: (p: string, e: 'utf8') => string };
    const css = readFileSync('src/ui/styles/career-result.css', 'utf8');
    expect(css).toMatch(/\.careerResult\s*\{[^}]*text-align:\s*center/);
    expect(css).toMatch(/\.careerResult \.careerResultLinks\s*\{[^}]*align-items:\s*center/);
  });

  it('shows defeat', async () => {
    const r = await played({}, 1);
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.textContent).toContain('Defeat');
    const quote = page.querySelector(`.${WIN_QUOTE_CLASS}`)?.textContent ?? '';
    expect(LOSS_QUOTES.map((q) => `“${q}”`)).toContain(quote);
  });

  it('failSave leaves the result unsaved and Retry saving recovers it', async () => {
    const r = await played({ failSave: true });
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('injected save failure');
    page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`)?.click();
    await flush();
    expect(page.querySelector(`#${RETRY_SAVE_ID}`)).toBeNull();
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it('Retry saving keeps the warning when the store still fails', async () => {
    const real = createLocalSaveStore(createMemoryStorage(), clock);
    let failing = false;
    const store: SaveStore = {
      ...real,
      save: (s) => (failing ? Promise.resolve({ ok: false, error: { kind: 'storage', message: 'disk full' } } as Result<SaveV2>) : real.save(s)),
    };
    const r = await pendingRig({}, { store });
    await real.save(r.save);
    m.createGame.mockReturnValue(fakeGame());
    r.screens.loading(null).mount(r.host);
    await flush();
    failing = true;
    launchOf().onEnd?.(WIN);
    await flush();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Could not access storage.');
    page.querySelector<HTMLButtonElement>(`#${RETRY_SAVE_ID}`)?.click();
    await flush();
    expect(page.querySelector(`#${RETRY_SAVE_ID}`)).not.toBeNull();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Could not access storage.');
  });

  it('a throwing store.save is reported, not thrown', async () => {
    const real = createLocalSaveStore(createMemoryStorage(), clock);
    let throwing = false;
    const store: SaveStore = {
      ...real,
      save: (s) => (throwing ? Promise.reject(new Error('kaboom')) : real.save(s)),
    };
    const r = await pendingRig({}, { store });
    await real.save(r.save);
    m.createGame.mockReturnValue(fakeGame());
    r.screens.loading(null).mount(r.host);
    await flush();
    throwing = true;
    launchOf().onEnd?.(WIN);
    await flush();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Something went wrong while saving.');
  });

  it('a snagged opponent is announced as Snagged, never Captured', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig({}, {});
    r.screens.loading(null).mount(r.host);
    await started();
    launchOf().onEnd?.({ ...WIN, capturedIndices: [0] });
    await flush();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    const line = [...page.querySelectorAll('p')].find((p) => /^Snagged /.test(p.textContent));
    expect(line?.textContent).toMatch(/^Snagged .+!$/);
    expect(page.textContent).not.toMatch(FORBIDDEN_WORDS_RE);
  });

  it.each([1, -1])('says why a snagged opponent did not join when the fight is not won (winner %i)', async (winner) => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig({}, {});
    r.screens.loading(null).mount(r.host);
    await started();
    launchOf().onEnd?.({ ...WIN, winner, capturedIndices: [0] });
    await flush();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.textContent).toMatch(/Snagged .+, but the fight was not won, so it did not join your Garrison\./);
    expect(page.textContent).not.toMatch(FORBIDDEN_WORDS_RE);
  });

  it('tester results mention the real save when progress is kept', async () => {
    const session = newSession();
    session.enable();
    session.setOption('keepProgress', true);
    const r = await played({}, 0, { tester: session });
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.textContent).toContain('written to your real save');
  });

  it('tester results say the throwaway slot took the win while progress is not kept (moved from the tester-mode e2e)', async () => {
    const session = newSession();
    session.enable();
    const r = await played({}, 0, { tester: session });
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('.testerWarn')?.textContent).toContain('written to the throwaway slot');
    expect(page.textContent).not.toContain('written to your real save');
    expect(page.textContent).toMatch(/gained \d+ XP/);
  });

  it.each([true, false])('tester results that did not save are not said to be written (keep progress %s)', async (keep) => {
    const session = newSession();
    session.enable();
    session.setOption('keepProgress', keep);
    const r = await played({ failSave: true }, 0, { tester: session });
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Could not save progress');
    expect(page.textContent).not.toContain('was written to');
  });

  it('a redraw after keep progress goes on still names the throwaway slot the result went to', async () => {
    const session = newSession();
    session.enable();
    const r = await played({}, 0, { tester: session });
    session.setOption('keepProgress', true);
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('.testerWarn')?.textContent).toContain('written to the throwaway slot');
  });

  it('a result saved before tester mode went on is still said to be in the real save', async () => {
    const session = newSession();
    const r = await played({}, 0, { tester: session });
    session.enable();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('.testerWarn')?.textContent).toContain('written to your real save');
  });
});

describe('enemyAgent', () => {
  it('falls back to a bot with an empty roster and a scripted AI otherwise', async () => {
    const save = freshSave();
    const { RandomBot, ScriptedAI } = await import('@core/lazy-index');
    expect(await enemyAgent({ p1: [], p2: [] })).toBeInstanceOf(RandomBot);
    expect(await enemyAgent(toCoreSetup(uiFor(save), save, 1))).toBeInstanceOf(ScriptedAI);
  });
});

describe('a save write that throws', () => {
  it('warns in plain words, not with the browser message', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const real = createLocalSaveStore(createMemoryStorage(), clock);
    let failing = false;
    const store: SaveStore = { ...real, save: (s) => (failing ? Promise.reject(new Error('QuotaExceededError: raw')) : real.save(s)) };
    m.createGame.mockReturnValue(fakeGame());
    const r = await pendingRig({}, { store });
    await real.save(r.save);
    failing = true;
    r.screens.loading(null).mount(r.host);
    await started();
    launchOf().onEnd?.({ ...WIN, winner: 0 });
    await flush();
    const page = document.createElement('div');
    r.screens.victory(null).mount(page);
    expect(page.querySelector('[role=alert]')?.textContent).toContain('Something went wrong while saving.');
    expect(page.textContent).not.toContain('QuotaExceededError');
  });
});
