// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { noteRouteChange } from '@ui/keyboard';
import { createRigs, fakeGame, flush } from './flow-kit';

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

const { AppFlow, CINEMATIC_ID } = await import('./flow');
const { rig } = createRigs(AppFlow);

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


describe('AppFlow.screens', () => {
  it('provides the story screens and redirects battleground to the garrison', async () => {
    const r = await rig();
    for (const k of ['newGame', 'storyMode', 'battleground', 'currentObjectives', 'settings', 'keyBindings', 'garrison', 'loading', 'victory', 'replay', 'gameMaster'] as const) {
      expect(typeof r.screens[k]).toBe('function');
    }
    const s = r.screens.battleground(null);
    s.mount(r.host);
    expect(r.navigate).toHaveBeenCalledWith('garrison');
    expect(() => {
      s.unmount();
    }).not.toThrow();
    expect(r.host.children).toHaveLength(0);
  });

  it('the character screen reads the store, not the local-storage mirror', async () => {
    const r = await rig();
    await r.store.save({ ...r.save, garrison: [{ id: 'hx', experience: 0, characterName: 'Fiara' }] });
    localStorage.clear();
    r.screens.character('hx').mount(r.host);
    await flush();
    expect(r.host.querySelector('h1')?.textContent).not.toBe('Unknown character');
    expect(r.host.querySelector('h1')?.textContent).toBe('Fiara');
  });

  it.each([
    ['garrison', null],
    ['character', 'hx'],
  ] as const)('the %s screen says an unreadable save could not be loaded, never that it has no heroes', async (k, param) => {
    const r = await rig();
    await r.store.save({ ...r.save, garrison: [{ id: 'hx', experience: 0, characterName: 'Fiara' }] });
    const load = vi.spyOn(r.store, 'load').mockResolvedValue({ ok: false, error: { kind: 'storage', message: 'database busy' } });
    r.screens[k](param).mount(r.host);
    await flush();
    await vi.waitFor(() => { expect(r.host.textContent).toContain('Could not load your heroes. Try again.'); });
    expect(r.host.textContent).not.toMatch(/No heroes yet|Unknown character/);
    load.mockRestore();
    [...r.host.querySelectorAll('button')].find((b) => b.textContent === 'Retry')?.click();
    await flush();
    expect(r.host.textContent).toContain('Fiara');
  });

  it('mounts and unmounts the objectives, settings, key-binding and replay screens', async () => {
    const r = await rig();
    const expected = [
      ['currentObjectives', 'Objectives'],
      ['settings', 'Settings'],
      ['keyBindings', 'Key Bindings'],
      ['replay', 'Replay Viewer'],
    ] as const;
    const seen = new Set<string>();
    for (const [k, text] of expected) {
      expect(r.host.children).toHaveLength(0);
      const s = r.screens[k](null);
      expect(() => {
        s.mount(r.host);
      }).not.toThrow();
      expect(r.host.children.length).toBeGreaterThan(0);
      expect(r.host.textContent).toContain(text);
      seen.add(r.host.innerHTML);
      s.unmount();
      expect(r.host.children).toHaveLength(0);
    }
    expect(seen.size).toBe(expected.length);
  });

  it('the recording flag hands the replay screen the store', async () => {
    const r = await rig({ record: true });
    const s = r.screens.replay(null);
    s.mount(r.host);
    expect(r.replays.list).toHaveBeenCalledTimes(1);
    s.unmount();
  });

  it('with recording off the replay screen still lists the playtests already kept', async () => {
    const r = await rig({ record: false });
    const s = r.screens.replay(null);
    s.mount(r.host);
    expect(r.replays.list).toHaveBeenCalledTimes(1);
    s.unmount();
  });
});

describe('cinematic screens', () => {
  it('has exactly one h1 on story, new game, WebGL-error and failGame paths', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await rig();
    r.screens.storyMode(null).mount(r.host);
    await flush();
    expect(r.host.querySelectorAll('h1')).toHaveLength(1);
    expect(r.host.querySelector('h1')?.textContent).toBe('Story');
    expect(r.host.querySelector('h1')?.classList.contains('srOnly')).toBe(true);
    r.host.replaceChildren();
    await r.store.clear();
    r.screens.newGame(null).mount(r.host);
    await flush();
    expect(r.host.querySelectorAll('h1')).toHaveLength(1);
    expect(r.host.querySelector('h1')?.textContent).toBe('New game');
    r.host.replaceChildren();
    m.webgl = false;
    r.screens.storyMode(null).mount(r.host);
    expect(r.host.querySelectorAll('h1')).toHaveLength(1);
    r.host.replaceChildren();
    m.webgl = true;
    const f = await rig({ failGame: true });
    f.screens.storyMode(null).mount(f.host);
    await flush();
    expect(f.host.querySelectorAll('h1')).toHaveLength(1);
    expect(f.host.querySelector('h1')?.textContent).toBe('The intro could not start');
  });

  it('shows the WebGL error without WebGL', async () => {
    m.webgl = false;
    const r = await rig();
    const s = r.screens.storyMode(null);
    s.mount(r.host);
    expect(r.host.querySelector(`#${CINEMATIC_ID}`)).not.toBeNull();
    expect(m.createGame).not.toHaveBeenCalled();
    s.unmount();
    expect(r.host.querySelector(`#${CINEMATIC_ID}`)).toBeNull();
  });

  it('story mode creates the game and leaves for main once when the chain ends', async () => {
    const g = fakeGame();
    m.createGame.mockReturnValue(g);
    const r = await rig();
    const s = r.screens.storyMode(null);
    s.mount(r.host);
    await flush();
    expect(r.host.querySelector(`#${CINEMATIC_ID} #game`)).not.toBeNull();
    const opts = m.createGame.mock.calls[0]?.[2] as { onEnd: () => void };
    opts.onEnd();
    opts.onEnd();
    expect(r.navigate).toHaveBeenCalledExactlyOnceWith('main');
    s.unmount();
    expect(g.destroy).toHaveBeenCalledWith(true);
    await flush();
    expect(r.host.querySelector(`#${CINEMATIC_ID}`)).toBeNull();
  });

  it('story mode opened from Help returns to Help when the chain ends', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await rig();
    noteRouteChange('help', 'storyMode');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const s = r.screens.storyMode(null);
    s.mount(r.host);
    await flush();
    (m.createGame.mock.calls[0]?.[2] as { onEnd: () => void }).onEnd();
    expect(back).toHaveBeenCalledOnce();
    back.mockRestore();
    s.unmount();
    noteRouteChange('main', 'storyMode');
  });

  it('ignores onEnd after unmount', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await rig();
    const s = r.screens.storyMode(null);
    s.mount(r.host);
    await flush();
    const opts = m.createGame.mock.calls[0]?.[2] as { onEnd: () => void };
    s.unmount();
    opts.onEnd();
    expect(r.navigate).not.toHaveBeenCalled();
  });

  it('does not create the game when unmounted before the chunk loads', async () => {
    const r = await rig();
    const s = r.screens.storyMode(null);
    s.mount(r.host);
    s.unmount();
    await flush();
    expect(m.createGame).not.toHaveBeenCalled();
  });

  it('shows an error screen when the game throws (failGame)', async () => {
    const r = await rig({ failGame: true });
    r.screens.storyMode(null).mount(r.host);
    await flush();
    expect(r.host.textContent).toContain('The intro could not start');
    expect(r.host.textContent).toContain('Something went wrong.');
    expect(r.host.textContent).not.toContain('WebGL unsupported');
  });

  it('shows an error screen when createGame throws a non-Error', async () => {
    m.createGame.mockImplementation(() => {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- test rejects with a non-Error value on purpose
      throw 'boom';
    });
    const r = await rig();
    r.screens.storyMode(null).mount(r.host);
    await flush();
    expect(r.host.querySelector('[role=alert]')?.getAttribute('data-cause')).toBe('boom');
  });

  it('new game saves a fresh game when the intro ends, then goes to the garrison', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await rig();
    await r.store.clear();
    r.screens.newGame(null).mount(r.host);
    await flush();
    (m.createGame.mock.calls[0]?.[2] as { onEnd: () => void }).onEnd();
    await flush();
    expect(r.navigate).toHaveBeenCalledWith('garrison');
    const loaded = await r.store.load();
    expect(loaded.ok && loaded.value.garrison.length).toBeGreaterThan(0);
  });
  it('new game shows the error and stays put when the save fails', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await rig();
    await r.store.clear(); // with a save it asks first (new-game-asks.dom.test.ts)
    vi.spyOn(r.store, 'save').mockResolvedValue({ ok: false, error: { kind: 'storage', message: 'quota' } });
    r.screens.newGame(null).mount(r.host);
    await flush();
    (m.createGame.mock.calls[0]?.[2] as { onEnd: () => void }).onEnd();
    await flush();
    expect(r.navigate).not.toHaveBeenCalledWith('garrison');
    expect(r.host.textContent).toContain('Could not access storage.');
  });

  it('new game does not navigate when unmounted before the save resolves', async () => {
    m.createGame.mockReturnValue(fakeGame());
    const r = await rig();
    await r.store.clear();
    let done: (v: Awaited<ReturnType<typeof r.store.save>>) => void = () => undefined;
    vi.spyOn(r.store, 'save').mockReturnValue(new Promise((res) => { done = res; }));
    const s = r.screens.newGame(null);
    s.mount(r.host);
    await flush();
    (m.createGame.mock.calls[0]?.[2] as { onEnd: () => void }).onEnd();
    s.unmount();
    done({ ok: false, error: { kind: 'storage', message: 'late' } });
    await flush();
    expect(r.navigate).not.toHaveBeenCalledWith('garrison');
  });
});
