import { expect, vi } from 'vitest';
import { newGame, seedSfc32, type ReplayFile, type SaveV1 } from '@core/menu-index';
import type { MatchSetup as UiSetup } from '@ui/screens/garrison-model';
import type { ArenaLaunch, MatchEnd } from '../scenes/launch';
import { DEFAULT_UI_FLAGS, type UiFlags } from '../platform/flags';
import { createLocalSaveStore } from '../platform/storage/local-save-store';
import { createMemoryStorage, type SaveStore } from '../platform/storage/save-store';
import { TesterSession } from '../platform/tester/session';
import type { ReplayStore } from '../platform/storage/replay-store';
import type { AppFlow } from './flow';

/** Shared helpers for the flow-*.dom.test.ts files. vi.hoisted/vi.mock blocks stay in each test file. */

/** The hoisted mock handles each test file declares with vi.hoisted. */
export interface FlowMocks {
  webgl: boolean;
  createGame: ReturnType<typeof vi.fn>;
  persistence: ReturnType<typeof vi.fn>;
  download: ReturnType<typeof vi.fn>;
}

export const started = (m: FlowMocks): Promise<void> => vi.waitFor(() => { expect(m.createGame).toHaveBeenCalled(); });
export const flush = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await new Promise<void>((r) => setTimeout(r, 0));
};

export interface FakeGame {
  destroy: ReturnType<typeof vi.fn>;
  events: { once: (e: string, fn: () => void) => void };
}
export function fakeGame(): FakeGame {
  return {
    destroy: vi.fn(),
    events: { once: (_e, fn) => {
        queueMicrotask(fn);
      },
    },
  };
}

export const clock = (): number => 1_700_000_000_000;
export const WIN: MatchEnd = { winner: 0, activeSlot: 0, capturedIndices: [] };
export const FAKE_REPLAY = { fake: true } as unknown as ReplayFile;
export const memTesterStore = { getItem: () => null };
export const newSession = (): TesterSession => new TesterSession(undefined, memTesterStore);

export function freshSave(): SaveV1 {
  return newGame(seedSfc32(1, 'meta'), { now: clock });
}

export function uiFor(save: SaveV1, mode: UiSetup['mode'] = 'battle'): UiSetup {
  const hero = save.garrison[0];
  if (!hero) throw new Error('new game has a garrison');
  return {
    mode,
    heroes: [hero],
    opponents: [{ id: 'opp', experience: 1, characterName: 'Dummy' }],
  };
}

export type Flow = InstanceType<typeof AppFlow>;
export interface Rig {
  flow: Flow;
  store: SaveStore;
  navigate: ReturnType<typeof vi.fn>;
  replays: { add: ReturnType<typeof vi.fn>; list: ReturnType<typeof vi.fn> };
  host: HTMLElement;
  save: SaveV1;
  screens: ReturnType<Flow['screens']>;
}
export interface Over {
  store?: SaveStore;
  tester?: TesterSession;
}

/** The rig builders, bound to the AppFlow class each test file imports after its vi.mock calls. */
export function createRigs(FlowClass: typeof AppFlow): {
  rig: (flags?: Partial<UiFlags>, over?: Over) => Promise<Rig>;
  pendingRig: (flags?: Partial<UiFlags>, over?: Over) => Promise<Rig>;
} {
  async function rig(flags: Partial<UiFlags> = {}, over: Over = {}): Promise<Rig> {
    const real = createLocalSaveStore(createMemoryStorage(), clock);
    const save = freshSave();
    await real.save(save);
    const store = over.store ?? real;
    const navigate = vi.fn();
    const replays = { add: vi.fn(() => Promise.resolve()), list: vi.fn(() => Promise.resolve([])) };
    const flow = new FlowClass({
      store,
      flags: { ...DEFAULT_UI_FLAGS, seed: 5, ...flags },
      now: clock,
      navigate,
      replays: replays as unknown as ReplayStore, // eslint-disable-line @typescript-eslint/no-unnecessary-type-assertion
      ...(over.tester ? { tester: over.tester } : {}),
    });
    const host = document.createElement('div');
    document.body.append(host);
    return { flow, store, navigate, replays, host, save, screens: flow.screens() };
  }

  /** The garrison screen's onMatch hook is the only public way to set a pending match; set the private field directly. */
  function setPending(r: Rig): void {
    (r.flow as unknown as { pending: unknown }).pending = { ui: uiFor(r.save), seed: 5 };
  }

  async function pendingRig(flags: Partial<UiFlags> = {}, over: Over = {}): Promise<Rig> {
    const r = await rig(flags, over);
    setPending(r);
    return r;
  }
  return { rig, pendingRig };
}

export function launchOf(m: FlowMocks): ArenaLaunch {
  return m.createGame.mock.calls[0]?.[1] as ArenaLaunch;
}
