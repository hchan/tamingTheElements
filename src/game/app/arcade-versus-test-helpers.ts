// Shared setup for the arcade-versus DOM tests (arcade-versus-*.dom.test.ts). Not a test file.
import { beforeEach, afterEach, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { forgetPicks } from '@ui/screens/kept-pick';
import type { ArenaLaunch } from '../scenes/launch';
import type { ArcadeLaunchOptions, ArcadeResult } from './arcade-setup';
import { unmountArcade, type ArcadeVersusDeps } from './arcade-versus';

export const h = {
  webgl: true,
  created: [] as Array<{ host: HTMLElement; launch: unknown; destroyed: boolean }>,
  launches: [] as Array<{ pick: unknown; seed: number; opts: unknown }>,
  downloads: [] as unknown[],
  fxFail: false,
  dlFail: false,
};

export const webglMock = () => ({ detectWebgl: () => h.webgl });
export const phaserConfigMock = () => ({
  createGame: (host: HTMLElement, launch: unknown) => {
    let once: (() => void) | undefined;
    const g = {
      host,
      launch,
      destroyed: false,
      destroy() {
        g.destroyed = true;
        queueMicrotask(() => once?.());
      },
      events: { once: (_e: string, fn: () => void) => void (once = fn) },
    };
    h.created.push(g);
    return g;
  },
});
export const arcadeSetupMock = () => ({
  arcadeLaunch: (pick: unknown, seed: number, opts: unknown): ArenaLaunch => {
    h.launches.push({ pick, seed, opts });
    return { setup: {} as never };
  },
});
export const downloadMock = () => ({
  downloadReplay: (r: unknown) => {
    h.downloads.push(r);
    return h.dlFail ? Promise.reject(new Error('chunk failed')) : Promise.resolve();
  },
});
export const fxMock = async (orig: () => Promise<unknown>) => {
  if (h.fxFail) throw new Error('chunk failed');
  return orig();
};

export const ctx = {
  host: undefined as unknown as HTMLElement,
  navigate: undefined as unknown as ReturnType<typeof vi.fn<(route: string) => void>>,
};
export const deps = (over: Partial<ArcadeVersusDeps> = {}): ArcadeVersusDeps => ({
  flags: DEFAULT_UI_FLAGS,
  now: () => 1234,
  navigate: ctx.navigate,
  replays: { add: vi.fn() },
  ...over,
});

export const installArcadeHooks = (): void => {
  beforeEach(() => {
    forgetPicks();
    h.webgl = true;
    h.created.length = 0;
    h.launches.length = 0;
    h.downloads.length = 0;
    h.fxFail = false;
    h.dlFail = false;
    ctx.host = document.createElement('div');
    document.body.append(ctx.host);
    ctx.navigate = vi.fn();
  });
  afterEach(() => {
    unmountArcade();
    document.body.replaceChildren();
  });
};

export const submit = (): void => {
  ctx.host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
};
export const setSel = (id: string, value: string): void => {
  const s = ctx.host.querySelector<HTMLSelectElement>(`#${id}`);
  if (!s) throw new Error(id);
  s.value = value;
  s.dispatchEvent(new Event('change', { bubbles: true }));
};
export const lastOpts = (): ArcadeLaunchOptions => {
  const l = h.launches.at(-1);
  if (!l) throw new Error('no launch');
  return l.opts as ArcadeLaunchOptions;
};
export const result = (over: Partial<ArcadeResult> = {}): ArcadeResult =>
  ({ outcome: 'win', pick: { player: 'sindarosa', enemy: 'fiara', level: 'hard' }, ...over }) as ArcadeResult;
