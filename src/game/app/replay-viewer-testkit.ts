// Shared mount helpers and per-test setup for the replay viewer DOM tests (split from replay-viewer.dom.test.ts).
import { afterEach, beforeAll, beforeEach } from 'vitest';
import { SIM_VERSION } from '@core/menu-index';
import type { PlaybackStatus } from '../scenes/launch';
import { byIdAs as $ } from '@ui/typed-byid-testkit';
import { replayViewerScreen, type ViewerDeps } from './replay-viewer';
import { flush } from './flow-kit';
import { h } from './replay-viewer-mocks-testkit';

export const replayOf = (simVersion: number = SIM_VERSION, tickCount = 100): { header: { simVersion: number; tickCount: number } } => ({ header: { simVersion, tickCount } });

export let host: HTMLElement;
let unmounts: Array<() => void>;

// Registers the shared hooks; call once at the top of a test file.
export function useViewerHarness(): void {
  // The viewer loads these lazily with dynamic import(). A cold first import is real module resolution and transform work, so
  // under CPU load it outlasts a fixed count of setTimeout(0) turns in flush(). Load them once up front so tests only wait on
  // already-resolved promises.
  beforeAll(async () => {
    await Promise.all([import('@core/lazy-index'), import('./input-display'), import('../boot/phaser-config')]);
  });
  beforeEach(() => {
    h.webgl = true;
    h.created.length = 0;
    h.validate = undefined;
    h.parse = undefined;
    window.history.replaceState(null, ''); // an opened replay is kept on the history entry
    unmounts = [];
    host =document.createElement('div');
    document.body.append(host);
  });
  afterEach(async () => {
    for (const u of unmounts) u();
    await flush();
    document.body.replaceChildren();
  });
}

export function mount(over: Partial<ViewerDeps> = {}): { unmount: () => void } {
  const screen = replayViewerScreen({ replays: undefined, forceNoWebgl: false, ...over });
  screen.mount(host);
  unmounts.push(() => { screen.unmount(); });
  return screen;
}
// Node reports unhandled rejections after the microtask queue drains, so wait one setImmediate turn (not a timer sleep).
export const nextMacrotask = (): Promise<void> =>
  new Promise((done) => { (globalThis as unknown as { setImmediate: (f: () => void) => void }).setImmediate(done); });
export async function chooseFile(text: string): Promise<void> {
  const input = $<HTMLInputElement>('replayFile');
  const file = new File([text], 'x.replay.json', { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
  await flush();
}

export const status = (over: Partial<PlaybackStatus> = {}): PlaybackStatus => ({ tick: 5, total: 100, state: 'playing', paused: false, speed: 1, ...over });
