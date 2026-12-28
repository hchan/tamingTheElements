// @vitest-environment happy-dom
// Nothing is left between Versus fights: window/document listeners, timers, frames and nodes do not grow over many fights,
// and a late callback or timer of an old fight does nothing in the new one (nothing-left-between-fights-1228).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRELOAD_READY } from '../scenes/launch';
import { ARCADE_REMATCH_ID } from '@ui/screens/arcade-versus-results';
import { mountArcade, unmountArcade } from './arcade-versus';
import { ctx, deps, h, installArcadeHooks, lastOpts, result, submit } from './arcade-versus-test-helpers';
import { FIGHT_OVER_EVENT, FIRST_RUN_HINT_ID, FIRST_RUN_KEY } from './first-run-hint';

/** A game whose events really subscribe and unsubscribe, so the first-run card can wait for the arena and be dropped with it. */
const games = vi.hoisted(() => [] as Array<{ emit: (e: string) => void; listening: () => number }>);
vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', () => ({
  createGame: () => {
    const subs = new Map<string, Set<() => void>>();
    const emit = (e: string): void => {
      const now = [...(subs.get(e) ?? [])];
      subs.delete(e);
      for (const fn of now) fn();
    };
    games.push({ emit, listening: () => [...subs.values()].reduce((n, s) => n + s.size, 0) });
    return {
      scene: { getScene: () => null },
      registry: { get: () => undefined },
      events: {
        once: (e: string, fn: () => void) => void (subs.get(e) ?? subs.set(e, new Set()).get(e))?.add(fn),
        off: (e: string, fn: () => void) => void subs.get(e)?.delete(fn),
      },
      destroy: () => { queueMicrotask(() => { emit('destroy'); }); },
    };
  },
}));
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

/** The listeners on window and document that are on right now, as "where type". */
const on: Array<{ where: string; type: string; fn: unknown; capture: boolean }> = [];
function track(where: string, target: Window | Document): void {
  const add = target.addEventListener.bind(target);
  const remove = target.removeEventListener.bind(target);
  const find = (type: string, fn: unknown, capture: boolean): number => on.findIndex((l) => l.where === where && l.type === type && l.fn === fn && l.capture === capture);
  const captureOf = (o: unknown): boolean => (typeof o === 'boolean' ? o : (o as AddEventListenerOptions | undefined)?.capture === true);
  vi.spyOn(target, 'addEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => {
    if (find(type, fn, captureOf(o)) < 0) on.push({ where, type, fn, capture: captureOf(o) });
    add(type, fn, o);
  });
  vi.spyOn(target, 'removeEventListener').mockImplementation((type: string, fn: EventListenerOrEventListenerObject, o?: boolean | EventListenerOptions) => {
    const i = find(type, fn, captureOf(o));
    if (i >= 0) on.splice(i, 1);
    remove(type, fn, o);
  });
}

/** Lets lazy chunks load and the one-frame game teardown finish. */
const settle = async (): Promise<void> => {
  await vi.dynamicImportSettled();
  await vi.advanceTimersByTimeAsync(0);
  await vi.dynamicImportSettled();
};
const wait = (ms: number): Promise<unknown> => vi.advanceTimersByTimeAsync(ms);
/** Longer than every timer of a fight or a results screen. */
const LONG_MS = 30_000;
const FRAME_MS = 20;

interface Live {
  readonly listeners: readonly string[];
  readonly timers: number;
  readonly nodes: number;
  readonly gameEvents: number;
}
const live = (): Live => ({
  listeners: on.map((l) => `${l.where} ${l.type}`).sort(),
  timers: vi.getTimerCount(),
  nodes: document.body.querySelectorAll('*').length,
  gameEvents: games.reduce((n, g) => n + g.listening(), 0),
});

/** The picker, on screen for a few frames (as long as any player), then Fight! */
async function start(): Promise<void> {
  localStorage.removeItem(FIRST_RUN_KEY); // the first-run card every time, the fight with the most to leave behind
  mountArcade(ctx.host, deps());
  await wait(50);
  submit();
}
async function fight(): Promise<void> {
  await start();
  await settle();
}
const rematchButton = (): HTMLButtonElement => {
  const b = ctx.host.querySelector<HTMLButtonElement>(`#${ARCADE_REMATCH_ID}`);
  if (!b) throw new Error('no rematch button');
  return b;
};
/** Timers still pending one frame after each leave: the fight's own are cancelled by then. */
const pending: number[] = [];
const leave = async (): Promise<void> => {
  unmountArcade();
  await settle();
  await wait(FRAME_MS);
  pending.push(vi.getTimerCount());
};

const CARD_UP = 'with the first-run card up';

/** Every way out of a fight, then back to the menu. */
const WAYS: Readonly<Record<string, () => Promise<void>>> = {
  'while loading': async () => {
    await start();
    await leave();
  },
  'during the intro': async () => {
    await fight();
    games.at(-1)?.emit(PRELOAD_READY);
    await leave();
  },
  [CARD_UP]: async () => {
    await fight();
    games.at(-1)?.emit(PRELOAD_READY);
    window.dispatchEvent(new Event(FIGHT_OVER_EVENT));
    expect(ctx.host.querySelector(`#${FIRST_RUN_HINT_ID}`)).not.toBeNull();
    await leave();
  },
  'mid fight': async () => {
    await fight();
    await wait(LONG_MS);
    await leave();
  },
  'during the result animation': async () => {
    await fight();
    lastOpts().onResult(result());
    await settle();
    await leave();
  },
  'Rematch during the result animation': async () => {
    await fight();
    lastOpts().onResult(result());
    await settle();
    rematchButton().click();
    await settle();
    await leave();
  },
};

beforeEach(() => {
  vi.useFakeTimers();
  games.length = 0;
  on.length = 0;
  pending.length = 0;
  track('window', window);
  track('document', document);
});
installArcadeHooks();
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('nothing is left between Versus fights', () => {
  it.each(Object.keys(WAYS))('leaving %s again and again leaves nothing more behind', async (way) => {
    const round = async (): Promise<Live> => {
      await WAYS[way]?.();
      await wait(LONG_MS);
      return live();
    };
    // The first rounds install the once-a-page things (styles, the Loading screen's Escape).
    await round();
    const first = await round();
    for (let i = 0; i < 4; i++) await round();
    expect(await round()).toEqual(first);
    expect(first.timers).toBe(0);
    expect(first.gameEvents).toBe(0);
    expect(ctx.host.childElementCount).toBe(0);
    // The first-run card's own fade is the one thing that runs on after a fight is left (it only marks the card as seen).
    if (way !== CARD_UP) expect(Math.max(...pending)).toBe(0);
  });

  it('ten rematches in a row hold no more than one', async () => {
    await fight();
    const rematch = async (): Promise<Live> => {
      lastOpts().onResult(result());
      await settle();
      rematchButton().click();
      await settle();
      await wait(LONG_MS);
      return live();
    };
    await rematch();
    const first = await rematch();
    for (let i = 0; i < 8; i++) await rematch();
    expect(await rematch()).toEqual(first);
    expect(h.launches).toHaveLength(12);
  });

  it('a late result or restart from an old fight does nothing in the new one', async () => {
    await fight();
    const old = lastOpts();
    old.onResult(result());
    await settle();
    rematchButton().click();
    await settle();
    const page = ctx.host.innerHTML;
    old.onResult(result({ outcome: 'lose' }));
    old.onRestart?.();
    await settle();
    expect(h.launches).toHaveLength(2);
    expect(ctx.host.innerHTML).toBe(page);
    await wait(LONG_MS);
    expect(ctx.host.querySelector('#game')).not.toBeNull();
    expect(ctx.host.querySelector('.matchEndWord')).toBeNull();
    expect(ctx.navigate).not.toHaveBeenCalled();
  });
});
