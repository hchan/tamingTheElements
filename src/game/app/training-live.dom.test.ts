// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArenaLaunch } from '../scenes/launch';
import { createTrainingPage } from './training';
import { TrainingDummy } from './training-dummy';
import { NO_COMMAND, rleEncode, type ReplayFile } from '../../core';
import type { ReplayStore } from '../platform/storage/replay-store';

const click = (page: ReturnType<typeof createTrainingPage>, row: string): void => {
  page.root.querySelector<HTMLButtonElement>(`[data-row=${row}]`)?.click();
};

// Every page a test mounts is disposed afterwards: its 50 Hz sampler must not outlive the jsdom/happy-dom environment.
const pages: ReturnType<typeof createTrainingPage>[] = [];
const mountPage = (runner: Parameters<typeof createTrainingPage>[1]): ReturnType<typeof createTrainingPage> => {
  const page = createTrainingPage(document, runner);
  pages.push(page);
  return page;
};
afterEach(() => {
  for (const p of pages.splice(0)) p.dispose();
  vi.useRealTimers();
});

const savedReplay = (p2: number[]): ReplayFile => ({ inputs: [rleEncode([0]), rleEncode(p2)] }) as unknown as ReplayFile;
const storeWith = (n: number): Pick<ReplayStore, 'list'> => ({
  list: () => Promise.resolve(Array.from({ length: n }, (_, i) => ({ id: n - i, savedAt: 1000 * (n - i), replay: savedReplay([n - i + 10]) })) as Awaited<ReturnType<ReplayStore['list']>>),
});

describe('training page ghost picker', () => {
  it('choosing a saved replay makes the dummy that ghost; with none saved the dummy just stands', async () => {
    const launches: ArenaLaunch[] = [];
    const page = createTrainingPage(document, () => ({ run: (l) => { launches.push(l); }, stop: vi.fn() }), storeWith(2));
    pages.push(page);
    await vi.waitFor(() => { expect(launches).toHaveLength(1); });
    await vi.waitFor(() => { expect(page.root.querySelector<HTMLButtonElement>('[data-row=ghost]')?.disabled).toBe(false); });
    for (let i = 0; i < 4; i++) click(page, 'ghost'); // Newest P1, Newest P2, Replay 2 P1, Replay 2 P2
    click(page, 'reset');
    const agent = launches[launches.length - 1]?.enemy;
    expect(agent?.observe({ self: { hp: 1 } } as never, 0)).toBe(11);
  });

  it('shows the empty state and keeps the standing dummy when no replay is saved', async () => {
    const launches: ArenaLaunch[] = [];
    const page = createTrainingPage(document, () => ({ run: (l) => { launches.push(l); }, stop: vi.fn() }), storeWith(0));
    pages.push(page);
    await vi.waitFor(() => { expect(launches).toHaveLength(1); });
    const row = page.root.querySelector<HTMLButtonElement>('[data-row=ghost]');
    expect(row?.disabled).toBe(true);
    click(page, 'ghost');
    click(page, 'reset');
    expect(launches[launches.length - 1]?.enemy).toBeInstanceOf(TrainingDummy);
    expect((launches[launches.length - 1]?.enemy as TrainingDummy).observe({ self: { hp: 1 } } as never, 0)).toBe(NO_COMMAND);
  });
});

describe('training page live match', () => {
  it('starts a dummy match; the panel mode reaches the live dummy and Reset restarts', async () => {
    const launches: ArenaLaunch[] = [];
    const stop = vi.fn();
    const page = mountPage(() => ({ run: (l) => { launches.push(l); }, stop }));
    await vi.waitFor(() => { expect(launches).toHaveLength(1); });
    const first = launches[0]?.enemy as TrainingDummy;
    expect(first).toBeInstanceOf(TrainingDummy);
    expect(first.getMode()).toBe('stand');

    click(page, 'dummyMode');
    expect(first.getMode()).not.toBe('stand');
    const chosen = first.getMode();

    click(page, 'reset');
    expect(launches).toHaveLength(2);
    const second = launches[1]?.enemy as TrainingDummy;
    expect(second).not.toBe(first);
    expect(second.getMode()).toBe(chosen);

    page.dispose();
    expect(stop).toHaveBeenCalledOnce();
    click(page, 'reset');
    expect(launches).toHaveLength(2);
  });

  it('a finished match restarts instead of showing results', async () => {
    const launches: ArenaLaunch[] = [];
    mountPage(() => ({ run: (l) => { launches.push(l); }, stop: () => undefined }));
    await vi.waitFor(() => { expect(launches).toHaveLength(1); });
    launches[0]?.onRestart?.();
    expect(launches).toHaveLength(2);
  });
});

describe('training page timers', () => {
  it('dispose clears the input sampler so nothing fires after teardown', () => {
    vi.useFakeTimers();
    const page = mountPage(() => ({ run: () => undefined, stop: () => undefined }));
    expect(vi.getTimerCount()).toBe(1);
    page.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a sampler tick that fires after dispose does not touch the DOM', () => {
    vi.useFakeTimers();
    const page = mountPage(() => ({ run: () => undefined, stop: () => undefined }));
    vi.advanceTimersByTime(100);
    // Simulate a clear that missed the interval: dispose cannot cancel it, so the tick itself must be inert.
    const miss = vi.spyOn(globalThis, 'clearInterval').mockImplementation(() => undefined);
    page.dispose();
    miss.mockRestore();
    const before = page.root.innerHTML;
    vi.advanceTimersByTime(1000);
    expect(page.root.innerHTML).toBe(before);
  });
});

describe('training page dummy clip', () => {
  const status = (page: ReturnType<typeof createTrainingPage>): string =>
    page.root.querySelector('[data-row=clipStatus]')?.textContent ?? '';

  it('record, stop and clear drive the slot and the live dummy clip', async () => {
    vi.useFakeTimers();
    try {
      const launches: ArenaLaunch[] = [];
      const page = mountPage(() => ({ run: (l) => { launches.push(l); }, stop: () => undefined }));
      await vi.waitFor(() => { expect(launches).toHaveLength(1); });
      const dummy = launches[0]?.enemy as TrainingDummy;
      const loadClip = vi.spyOn(dummy, 'loadClip');
      expect(status(page)).toBe('Dummy clip: none');

      click(page, 'clipRecord');
      expect(status(page)).toBe('Dummy clip: recording...');
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
      vi.advanceTimersByTime(100);
      click(page, 'clipStop');
      expect(status(page)).toMatch(/^Dummy clip: \d+f/);
      expect(loadClip.mock.lastCall?.[0].length).toBeGreaterThan(0);

      click(page, 'clipClear');
      expect(status(page)).toBe('Dummy clip: none');
      expect(loadClip).toHaveBeenLastCalledWith([]);
      page.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('a clip recorded before the session has loaded reaches the dummy once it is ready', async () => {
    vi.useFakeTimers();
    try {
      const launches: ArenaLaunch[] = [];
      const loadClip = vi.spyOn(TrainingDummy.prototype, 'loadClip');
      const page = mountPage(() => ({ run: (l) => { launches.push(l); }, stop: () => undefined }));
      // Synchronously after mount: the dynamic import of the session has not resolved, so no match exists yet.
      expect(launches).toHaveLength(0);
      click(page, 'clipRecord');
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
      vi.advanceTimersByTime(100);
      click(page, 'clipStop');
      expect(status(page)).toMatch(/^Dummy clip: \d+f/);
      expect(launches).toHaveLength(0);
      await vi.waitFor(() => { expect(launches).toHaveLength(1); });
      expect(status(page)).toMatch(/^Dummy clip: \d+f/);
      expect(launches[0]?.enemy).toBeInstanceOf(TrainingDummy);
      expect(loadClip.mock.lastCall?.[0].length).toBeGreaterThan(0);
      loadClip.mockRestore();
      page.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});

/** Phaser-like emitter: on/once/off chain, plus emit and a listener count. */
class FakeEmitter {
  private readonly ls = new Map<string, { fn: () => void; once: boolean }[]>();
  on(e: string, fn: () => void, once = false): this { this.ls.set(e, [...(this.ls.get(e) ?? []), { fn, once }]); return this; }
  once(e: string, fn: () => void): this { return this.on(e, fn, true); }
  off(e: string, fn: () => void): this { this.ls.set(e, (this.ls.get(e) ?? []).filter((l) => l.fn !== fn)); return this; }
  emit(e: string): void { for (const l of [...(this.ls.get(e) ?? [])]) { if (l.once) this.off(e, l.fn); l.fn(); } }
  listenerCount(e: string): number { return (this.ls.get(e) ?? []).length; }
}

// Last in the file: resetModules in setup would split later tests from the statically imported TrainingDummy class.
describe('training page view probes', () => {
  afterEach(() => { vi.doUnmock('./training-setup'); });

  // The real session hook also mounts Phaser-bound fx, so the session is faked down to the page's own probe hook.
  const setup = async (): Promise<{ page: Awaited<ReturnType<typeof mountFresh>>; arena: FakeEmitter; hits: { n: number } }> => {
    const arena = new FakeEmitter();
    const hits = { n: 3 };
    const view = { actionBar: () => undefined, arcade: () => ({ active: () => -1, comboHits: [hits.n], comboDamage: [hits.n * 10] }) };
    vi.resetModules();
    vi.doMock('./training-setup', () => ({
      trainingSession: (_run: unknown, _seed: number, _o: unknown, onScene: (a: unknown, v: unknown, al: unknown) => void) => {
        onScene({ events: arena }, view, () => 0);
        return { setMode: () => undefined, setClip: () => undefined, setGhost: () => undefined, setInfiniteMeter: () => undefined, dummyInput: () => 0, reset: () => undefined, start: () => undefined };
      },
    }));
    const page = await mountFresh();
    await vi.waitFor(() => { expect(arena.listenerCount('update')).toBe(1); });
    return { page, arena, hits };
  };
  const mountFresh = async (): Promise<ReturnType<typeof createTrainingPage>> => {
    const { createTrainingPage: create } = await import('./training');
    const page = create(document, () => ({ run: () => undefined, stop: () => undefined }), { list: () => Promise.resolve([]) });
    pages.push(page);
    return page;
  };

  it('stops updating the panel after dispose and removes its update listener', async () => {
    const { page, arena, hits } = await setup();
    arena.emit('update');
    expect(page.root.textContent).toContain('3 hits');
    page.dispose();
    hits.n = 5;
    arena.emit('update');
    expect(page.root.textContent).not.toContain('5 hits');
    expect(arena.listenerCount('update')).toBe(0);
  });

  it('removes the update listener when the arena shuts down', async () => {
    const { arena } = await setup();
    arena.emit('shutdown');
    expect(arena.listenerCount('update')).toBe(0);
  });
});
