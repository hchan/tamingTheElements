// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  /** As much of `Phaser.Game` as `createGame` and the guard touch; `step` behaves like Phaser's (destroy runs in a frame). */
  class Game {
    static last: Game | undefined;
    frames = 0;
    pendingDestroy = false;
    frameError: Error | undefined;
    teardownError: Error | undefined;
    sceneError: Error | undefined;
    canvas = document.createElement('canvas');
    loop = { stop: vi.fn() };
    listeners = new Map<string, Array<(...args: unknown[]) => void>>();
    events = {
      once: (e: string, fn: (...args: unknown[]) => void): void => {
        this.listeners.set(e, [...(this.listeners.get(e) ?? []), fn]);
      },
      emit: (e: string, ...args: unknown[]): void => {
        const fns = this.listeners.get(e) ?? [];
        this.listeners.delete(e);
        for (const fn of fns) fn(...args);
      },
    };
    started: string[] = [];
    scene = {
      stop: (): void => undefined,
      start: (key?: string): void => {
        if (this.sceneError) throw this.sceneError;
        this.started.push(key ?? '');
      },
    };
    destroy = vi.fn<(removeCanvas: boolean) => void>(() => {
      this.pendingDestroy = true;
    });
    constructor() {
      Game.last = this;
    }
    step: (time: number, delta: number) => void = () => {
      if (this.pendingDestroy) {
        if (this.teardownError) throw this.teardownError;
        this.events.emit('destroy');
        return;
      }
      if (this.frameError) throw this.frameError;
      this.frames += 1;
    };
  }
  return { Game };
});

vi.mock('phaser', () => {
  function Scene(): void {}
  const Phaser = { WEBGL: 2, Scale: { FIT: 3, CENTER_BOTH: 4 }, Scene, Game: fake.Game, Math: {}, Events: {}, GameObjects: {}, Textures: {}, Tweens: {}, Input: {}, Sound: {}, Loader: {}, Cameras: {}, Physics: {} };
  return { default: Phaser, ...Phaser };
});
vi.mock('./presentation', () => ({ installPresentation: () => undefined }));

import { CHARACTERS } from '@core/index';
import { destroyGame } from '../app/game-handle';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { PRELOAD_READY } from '../scenes/Preload';
import { teardown } from '../platform/test-hook';
import { SLOW_LOAD_MS } from './game-guard';
import { createGame } from './phaser-config';

let screen: HTMLElement;
let host: HTMLElement;

/** A game as the app makes one: `screen` > `host`, going into the arena once loading is done. */
function make(arena: Parameters<typeof createGame>[1] = true): InstanceType<typeof fake.Game> {
  createGame(host, arena);
  const game = fake.Game.last;
  if (!game) throw new Error('no game');
  host.append(game.canvas);
  game.events.emit('ready');
  return game;
}

const text = (): string => document.body.textContent;
const escape = (): void => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); };
const menu = (): HTMLAnchorElement | null => document.querySelector('a[href="#main"]');
const games: Array<InstanceType<typeof fake.Game>> = [];

beforeEach(() => {
  window.location.hash = '#versus';
  screen = document.createElement('div');
  host = document.createElement('div');
  screen.append(host);
  document.body.replaceChildren(screen);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  // Ends each game, so no window listener outlives its test.
  for (const g of games.splice(0)) g.events.emit('destroy');
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function started(arena?: Parameters<typeof createGame>[1]): InstanceType<typeof fake.Game> {
  const game = make(arena);
  games.push(game);
  return game;
}

describe('an error inside a running game', () => {
  it('says the game stopped, offers the menu and closes the game, without stopping the frame loop', () => {
    const game = started();
    game.events.emit(PRELOAD_READY);
    game.frameError = new Error('boom');
    expect(() => { game.step(0, 20); }).not.toThrow();
    expect(screen.querySelector('[role="alert"] h1')?.textContent).toBe('The game stopped');
    expect(text()).toContain('Something went wrong. Go back to the menu and start again.');
    expect(text()).not.toContain('boom');
    expect(menu()).not.toBeNull();
    expect(screen.querySelector('canvas')).toBeNull();
    expect(game.destroy).toHaveBeenCalledExactlyOnceWith(true);
    const destroyed = vi.fn();
    game.events.once('destroy', destroyed);
    game.step(20, 20);
    expect(destroyed).toHaveBeenCalledTimes(1);
  });

  it('does not leave the next screen waiting on a game that is already closed', async () => {
    const game = started();
    game.frameError = new Error('boom');
    game.step(0, 20);
    game.step(20, 20);
    const node = document.createElement('div');
    document.body.append(node);
    destroyGame(game, node);
    expect(node.isConnected).toBe(false);
    await expect(Promise.race([teardown.settled.then(() => 'settled'), new Promise((r) => { setTimeout(() => { r('stuck'); }, 50); })])).resolves.toBe('settled');
  });

  it('catches a scene that cannot start', () => {
    const game = started();
    game.sceneError = new Error('no scene');
    expect(() => { game.events.emit(PRELOAD_READY); }).not.toThrow();
    expect(text()).toContain('The game stopped');
    expect(game.destroy).toHaveBeenCalledWith(true);
  });

  it('releases whoever waits when closing the game itself throws', () => {
    const game = started();
    const destroyed = vi.fn();
    game.events.once('destroy', destroyed);
    game.teardownError = new Error('teardown');
    game.destroy(true);
    game.step(0, 20);
    expect(game.loop.stop).toHaveBeenCalledTimes(1);
    expect(destroyed).toHaveBeenCalledTimes(1);
  });
});

describe('a lost graphics context', () => {
  const lose = (game: InstanceType<typeof fake.Game>): void => { game.canvas.dispatchEvent(new Event('webglcontextlost')); };
  const restore = (game: InstanceType<typeof fake.Game>): void => { game.canvas.dispatchEvent(new Event('webglcontextrestored')); };

  it('says so with a reload and a menu link, and holds a local fight until the picture is back', () => {
    const game = started();
    game.events.emit(PRELOAD_READY);
    lose(game);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('The graphics stopped.');
    expect(host.querySelector('[role="alert"] button')?.textContent).toBe('Reload page');
    expect(menu()).not.toBeNull();
    expect(document.activeElement).toBe(document.body);
    game.step(0, 20);
    expect(game.frames).toBe(0);
    restore(game);
    expect(host.querySelector('[role="alert"]')).toBeNull();
    game.step(20, 20);
    expect(game.frames).toBe(1);
  });

  it('keeps the keys to the notice: none reaches what is under it, and Tab walks Reload and Back to menu', () => {
    const game = started();
    game.events.emit(PRELOAD_READY);
    // What a pause dialog is to the guard: a listener on the document and a focused button under the notice.
    const under = vi.fn();
    document.addEventListener('keydown', under);
    const hidden = document.createElement('button');
    document.body.append(hidden);
    hidden.focus();
    const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
      const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      (document.activeElement ?? document.body).dispatchEvent(e);
      return e;
    };
    const focused = (): string | undefined => document.activeElement?.textContent;
    lose(game);
    press('Escape');
    expect(press('Enter').defaultPrevented).toBe(true);
    expect(press(' ').defaultPrevented).toBe(true);
    press('Tab');
    expect(focused()).toBe('Reload page');
    expect(press('Enter').defaultPrevented).toBe(false);
    press('Tab');
    expect(focused()).toBe('Back to menu');
    press('Tab', { shiftKey: true });
    expect(focused()).toBe('Reload page');
    expect(under).not.toHaveBeenCalled();
    // Browser shortcuts are not the guard's business.
    expect(press('r', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(under).toHaveBeenCalledTimes(1);
    restore(game);
    press('Escape');
    expect(under).toHaveBeenCalledTimes(2);
    document.removeEventListener('keydown', under);
  });

  it('keeps an online match running', () => {
    const game = started({ net: {} } as Parameters<typeof createGame>[1]);
    lose(game);
    game.step(0, 20);
    expect(game.frames).toBe(1);
  });

  it('still closes the game when the player leaves while the context is lost', () => {
    const game = started();
    lose(game);
    const destroyed = vi.fn();
    game.events.once('destroy', destroyed);
    game.destroy(true);
    game.step(0, 20);
    expect(destroyed).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[role="alert"]')).toBeNull();
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.body.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });
});

describe('a loading screen', () => {
  it('Escape goes back to the menu while loading', () => {
    started();
    escape();
    expect(window.location.hash).toBe('#main');
  });

  it('leaves Escape alone when the screen already used it', () => {
    started();
    const own = (): void => { window.location.hash = '#settings'; };
    document.addEventListener('keydown', own);
    escape();
    document.removeEventListener('keydown', own);
    expect(window.location.hash).toBe('#settings');
  });

  it('shows a way back when loading takes long, and drops it and the Escape once loaded', () => {
    vi.useFakeTimers();
    const game = started();
    vi.advanceTimersByTime(SLOW_LOAD_MS - 1);
    expect(menu()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(menu()?.textContent).toBe('Back to menu');
    game.events.emit(PRELOAD_READY);
    expect(menu()).toBeNull();
    escape();
    expect(window.location.hash).toBe('#versus');
  });

  it('that takes long marks its way back for a pad (ui/pad-nav: B)', () => {
    vi.useFakeTimers();
    started();
    vi.advanceTimersByTime(SLOW_LOAD_MS);
    expect(menu()?.matches('[data-loading-back]')).toBe(true);
  });
});

describe('a fight whose pictures did not arrive', () => {
  const hero = CHARACTERS.find((c) => c.sprite === 'fiara')?.id;
  const match = { setup: { p1: [{ character: hero, xp: 0 }], p2: [{ character: hero, xp: 0 }] } } as unknown as Parameters<typeof createGame>[1];

  it('does not start without a fighter, and offers a reload and the menu', () => {
    const game = started(match);
    game.events.emit(PRELOAD_READY, ['map:fiara']);
    expect(game.started).toEqual([]);
    expect(screen.querySelector('[role="alert"] h1')?.textContent).toBe('A fighter did not load');
    expect(screen.querySelector('[role="alert"] button')?.textContent).toBe('Reload page');
    expect(menu()).not.toBeNull();
    expect(game.destroy).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('starts without a decoration, and says so', () => {
    resetNotices();
    const said: string[] = [];
    const off = onNotice((m) => { said.push(m); });
    const game = started(match);
    game.events.emit(PRELOAD_READY, ['sprite:fireball']);
    expect(game.started.length).toBe(1);
    expect(said).toEqual(['Some pictures did not load, so parts of the game look plain. Reload the page to fix it.']);
    expect(game.destroy).not.toHaveBeenCalled();
    off();
    resetNotices();
  });

  it('says nothing when everything arrived', () => {
    resetNotices();
    const said = vi.fn();
    const off = onNotice(said);
    const game = started(match);
    game.events.emit(PRELOAD_READY, []);
    expect(game.started.length).toBe(1);
    expect(said).not.toHaveBeenCalled();
    off();
  });
});
