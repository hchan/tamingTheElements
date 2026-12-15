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

import { ARCADE_SURVIVAL_ID } from '@ui/screens/arcade-versus';
import { arcadeRacesFor } from './arcade-pick';
import { arcadeVersusScreen, unmountArcade, type ArcadeVersusDeps } from './arcade-versus';
import { flush } from './flow-kit';
import { JOIN_IN_ID } from './join-in-screen';
import { survivalFoes } from './survival-run';
import { survivalBest } from '../platform/survival-best';

const SEED = 12345;
let host: HTMLElement;
let store: Pick<Storage, 'getItem' | 'setItem'>;

const memoryStore = (): Pick<Storage, 'getItem' | 'setItem'> => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const deps = (): ArcadeVersusDeps => ({
  flags: { ...DEFAULT_UI_FLAGS, seed: SEED },
  now: () => 0,
  navigate: vi.fn(),
  replays: { add: vi.fn() },
  survivalStore: store,
});
const lastLaunch = (): { pick: { player: string; enemy: string; level: string; lifePm?: number }; opts: ArcadeLaunchOptions } => {
  const l = h.launches.at(-1);
  if (!l) throw new Error('no launch');
  return l as never;
};
const result = (outcome: ArcadeResult['outcome'], pick: unknown): ArcadeResult => ({ outcome, pick }) as ArcadeResult;

beforeEach(() => {
  h.launches.length = 0;
  store = memoryStore();
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  unmountArcade();
  document.body.replaceChildren();
});

describe('Survival on the Versus screen', () => {
  it('a win starts the next round on the next foe, a loss shows the share line and keeps the best', async () => {
    arcadeVersusScreen(deps()).mount(host);
    host.querySelector<HTMLButtonElement>(`#${ARCADE_SURVIVAL_ID}`)?.click();
    await flush();
    const first = lastLaunch();
    const races = arcadeRacesFor('');
    const foes = survivalFoes(SEED, races.map((_, i) => i), races.indexOf(first.pick.player as never), 200).map((i) => races[i]);
    expect(first.pick.enemy).toBe(foes[0]);
    expect(first.pick.level).toBe('easy');
    expect(host.querySelector(`#${JOIN_IN_ID}`)).toBeNull();
    first.opts.onResult(result('win', first.pick));
    await flush();
    expect(h.launches).toHaveLength(2);
    expect(lastLaunch().pick.enemy).toBe(foes[1]);
    lastLaunch().opts.onResult(result('lose', lastLaunch().pick));
    expect(host.querySelector('#dailyResultRow')?.textContent).toContain('Survival: 1 win');
    expect(survivalBest(store)).toBe(1);
    expect(host.querySelector('.dailyResultNote')?.textContent).toBe('New best!');
    expect(host.querySelector('.dailyResultLine')?.textContent).toBe('Survival: 1 win');
  });

  it('round 2 starts with the winner\'s carried life, round 1 with full life', async () => {
    arcadeVersusScreen(deps()).mount(host);
    host.querySelector<HTMLButtonElement>(`#${ARCADE_SURVIVAL_ID}`)?.click();
    await flush();
    const first = lastLaunch();
    expect(first.pick.lifePm).toBeUndefined();
    first.opts.onResult({ ...result('win', first.pick), lifePm: 420 });
    await flush();
    expect(h.launches).toHaveLength(2);
    expect(lastLaunch().pick.lifePm).toBe(420);
  });

  it('a loss Rematch starts a new run at round 1 (easy foe, full life)', async () => {
    arcadeVersusScreen(deps()).mount(host);
    host.querySelector<HTMLButtonElement>(`#${ARCADE_SURVIVAL_ID}`)?.click();
    await flush();
    const first = lastLaunch();
    first.opts.onResult({ ...result('win', first.pick), lifePm: 300 });
    await flush();
    lastLaunch().opts.onResult(result('lose', lastLaunch().pick));
    host.querySelector<HTMLButtonElement>('#arcadeRematch, [id*="ematch"]')?.click();
    await flush();
    expect(h.launches).toHaveLength(3);
    expect(lastLaunch().pick.lifePm).toBeUndefined();
    expect(lastLaunch().pick.enemy).toBe(first.pick.enemy);
    expect(lastLaunch().pick.level).toBe('easy');
  });

  it('a normal Fight! start shows no Survival row', async () => {
    arcadeVersusScreen(deps()).mount(host);
    host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await flush();
    lastLaunch().opts.onResult(result('win', { player: 'sindarosa', enemy: 'fiara', level: 'normal' }));
    expect(host.querySelector('#dailyResultRow')).toBeNull();
    expect(h.launches).toHaveLength(1);
  });

  it('a late result after leaving a Survival round starts no round and keeps no best', async () => {
    const d = deps();
    const screen = arcadeVersusScreen(d);
    screen.mount(host);
    host.querySelector<HTMLButtonElement>(`#${ARCADE_SURVIVAL_ID}`)?.click();
    await flush();
    const first = lastLaunch();
    // The battle itself has no Escape handler here (the picker's was dropped), so a key does nothing before or after unmount.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    screen.unmount();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(d.navigate).not.toHaveBeenCalled();
    first.opts.onResult(result('win', first.pick));
    await flush();
    expect(h.launches).toHaveLength(1);
    first.opts.onResult(result('lose', first.pick));
    expect(survivalBest(store)).toBe(0);
  });

  it('Escape on the Survival share screen goes back to the menu, and unmount drops that listener', async () => {
    const d = deps();
    const screen = arcadeVersusScreen(d);
    screen.mount(host);
    host.querySelector<HTMLButtonElement>(`#${ARCADE_SURVIVAL_ID}`)?.click();
    await flush();
    lastLaunch().opts.onResult(result('lose', lastLaunch().pick));
    expect(host.querySelector('#dailyResultRow')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(d.navigate).toHaveBeenCalledWith('main');
    vi.mocked(d.navigate).mockClear();
    screen.unmount();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(d.navigate).not.toHaveBeenCalled();
  });
});
