/** "The graphics stopped." covers the screen: a pad press under it must not act on what the player cannot see. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { guardGame, type GuardedGame } from '../boot/game-guard';
import { resetPadUsed } from '../platform/input/pad-used';
import { screenCovered } from '../platform/input/screen-cover';
import { watchJoinPads } from './join-in-pad';
import { createPadLeave, type PadLeave } from './online-pad-leave';

const START = 9;
let frames: FrameRequestCallback[] = [];
let held: boolean[] = [];
let leave: PadLeave | undefined;
const offs: (() => void)[] = [];

const frame = (): void => {
  const due = frames;
  frames = [];
  for (const f of due) f(0);
};
const press = (pad: number, on: boolean): void => {
  held[pad] = on;
  frame();
};

/** The real guard over a fake game, so the notice is the one a player gets when the graphics context is lost. */
function guarded(): { lose(): void; restore(): void } {
  const host = document.createElement('div');
  document.body.append(host);
  const canvas = document.createElement('canvas');
  const ready: (() => void)[] = [];
  const game = {
    step: () => undefined,
    canvas,
    events: { once: (name: string, f: () => void) => { if (name === 'ready') ready.push(f); }, emit: () => false },
  } as unknown as GuardedGame;
  guardGame(game, host, { online: true, loading: false });
  for (const f of ready) f();
  return {
    lose: () => { canvas.dispatchEvent(new Event('webglcontextlost')); },
    restore: () => { canvas.dispatchEvent(new Event('webglcontextrestored')); },
  };
}

beforeEach(() => {
  resetPadUsed();
  frames = [];
  held = [false, false];
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => held.map((on, index) => ({ index, id: `pad ${String(index)}`, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === START && on, value: 0 })) })),
  });
});
afterEach(() => {
  leave?.watch(false);
  leave = undefined;
  for (const off of offs.splice(0)) off();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'getGamepads');
  document.body.replaceChildren();
});

describe('screenCovered', () => {
  it('follows the lost-graphics notice as it comes and goes', () => {
    const game = guarded();
    expect(screenCovered()).toBe(false);
    game.lose();
    expect(screenCovered()).toBe(true);
    game.restore();
    expect(screenCovered()).toBe(false);
  });

  it('is false without a page, or with one that cannot be searched', () => {
    vi.stubGlobal('document', undefined);
    expect(screenCovered()).toBe(false);
    vi.stubGlobal('document', {});
    expect(screenCovered()).toBe(false);
  });
});

describe('a gamepad under the cover', () => {
  it('opens no Leave prompt, and a button still held when the cover lifts is not a press', () => {
    const game = guarded();
    const screen = document.createElement('div');
    document.body.append(screen);
    leave = createPadLeave(screen, () => undefined);
    leave.watch(true);
    frame();
    game.lose();
    press(0, true);
    expect(leave.isOpen).toBe(false);
    game.restore();
    frame();
    expect(leave.isOpen).toBe(false);
    press(0, false);
    press(0, true);
    expect(leave.isOpen).toBe(true);
  });

  it('starts no friend joining, then or when the cover lifts with Start still held', () => {
    const game = guarded();
    const root = document.createElement('div');
    document.body.append(root);
    const picked = vi.fn();
    offs.push(watchJoinPads({ root, phase: () => 'open', press: picked, cancel: () => undefined, say: () => undefined }));
    frame();
    game.lose();
    press(1, true);
    game.restore();
    frame();
    expect(picked).not.toHaveBeenCalled();
    press(1, false);
    press(1, true);
    expect(picked).toHaveBeenCalledTimes(1);
  });
});
