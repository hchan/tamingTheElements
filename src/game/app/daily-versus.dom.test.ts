// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import type { ArenaLaunch } from '../scenes/launch';
import type { ArcadeLaunchOptions, ArcadeResult } from './arcade-setup';

const h = vi.hoisted(() => ({
  launches: [] as Array<{ pick: unknown; seed: number; opts: unknown }>,
}));

vi.mock('../boot/webgl-check', () => ({ detectWebgl: () => true }));
vi.mock('../boot/phaser-config', () => ({
  createGame: (host: HTMLElement, launch: unknown) => ({
    host,
    launch,
    destroy() {},
    events: { once: () => undefined },
  }),
}));
vi.mock('./arcade-setup', () => ({
  arcadeLaunch: (pick: unknown, seed: number, opts: unknown): ArenaLaunch => {
    h.launches.push({ pick, seed, opts });
    return { setup: {} as never };
  },
}));

import { ARCADE_DAILY_ID } from '@ui/screens/arcade-versus';
import { arcadeVersusScreen, unmountArcade, type ArcadeVersusDeps } from './arcade-versus';
import { dailyChallenge } from './daily-challenge';
import { dailyPick } from './daily-pick';
import { flush } from './flow-kit';
import { JOIN_IN_ID } from './join-in-screen';
import { seedForStage } from './tour-match';

const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
let host: HTMLElement;
let t: number;

const memoryStore = (): Pick<Storage, 'getItem' | 'setItem'> => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const deps = (): ArcadeVersusDeps => ({
  flags: DEFAULT_UI_FLAGS,
  now: () => t,
  navigate: vi.fn(),
  replays: { add: vi.fn() },
  dailyStore: memoryStore(),
});
const lastLaunch = (): { pick: { stage?: string }; seed: number; opts: ArcadeLaunchOptions } => {
  const l = h.launches.at(-1);
  if (!l) throw new Error('no launch');
  return l as never;
};

beforeEach(() => {
  h.launches.length = 0;
  t = NOW;
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  unmountArcade();
  document.body.replaceChildren();
});

describe('daily challenge on the Versus screen', () => {
  it('starts the day pick on the day seed, then shows the best line after a win', async () => {
    arcadeVersusScreen(deps()).mount(host);
    host.querySelector<HTMLButtonElement>(`#${ARCADE_DAILY_ID}`)?.click();
    await flush();
    const pick = dailyPick('2026-12-14');
    const l = lastLaunch();
    expect(l.pick).toMatchObject({ player: pick.player, enemy: pick.enemy, stage: pick.stage });
    expect(l.seed).toBe(seedForStage(dailyChallenge('2026-12-14').seed, pick.stage ?? ''));
    expect(host.querySelector(`#${JOIN_IN_ID}`)).toBeNull();
    t += 42_000;
    l.opts.onResult({ outcome: 'win', pick });
    expect(host.querySelector('#dailyResultRow')?.textContent).toContain('Daily Challenge 2026-12-14: Victory in 42s');
  });

  it('a normal Fight! start shows no daily row', async () => {
    arcadeVersusScreen(deps()).mount(host);
    host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    lastLaunch().opts.onResult({ outcome: 'win', pick: { player: 'sindarosa', enemy: 'fiara', level: 'normal' } } as ArcadeResult);
    expect(host.querySelector('#dailyResultRow')).toBeNull();
  });

  it('a late result after leaving the daily battle is ignored', async () => {
    const d = deps();
    const store = memoryStore();
    const setItem = vi.spyOn(store, 'setItem');
    const screen = arcadeVersusScreen({ ...d, dailyStore: store });
    screen.mount(host);
    host.querySelector<HTMLButtonElement>(`#${ARCADE_DAILY_ID}`)?.click();
    await flush();
    const l = lastLaunch();
    // The battle itself has no Escape handler here (the picker's was dropped), so a key does nothing before or after unmount.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    screen.unmount();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(d.navigate).not.toHaveBeenCalled();
    l.opts.onResult({ outcome: 'win', pick: dailyPick('2026-12-14') });
    expect(setItem).not.toHaveBeenCalled();
    expect(host.querySelector('#dailyResultRow')).toBeNull();
  });

  it('Escape on the daily result goes back to the menu, and unmount drops that listener', async () => {
    const d = deps();
    const screen = arcadeVersusScreen(d);
    screen.mount(host);
    host.querySelector<HTMLButtonElement>(`#${ARCADE_DAILY_ID}`)?.click();
    await flush();
    lastLaunch().opts.onResult({ outcome: 'win', pick: dailyPick('2026-12-14') });
    expect(host.querySelector('#dailyResultRow')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(d.navigate).toHaveBeenCalledWith('main');
    vi.mocked(d.navigate).mockClear();
    screen.unmount();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(d.navigate).not.toHaveBeenCalled();
  });
});
