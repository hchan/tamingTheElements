/** The stick deadzone from Settings holds in the menus too: a worn stick that drifts moves nothing once it is set wide enough. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAD_DEADZONE_DEFAULT, setPadDeadzone } from '../game/platform/input/pad-bindings';
import { createPadNav } from './pad-nav';
import { create as createPickerInput, type PickInputHandlers } from './screens/pick-input';

let down: number[] = [];
let stick = [0, 0];
let now = 0;
let poll: (nowMs: number) => boolean;
let frames: (() => void)[] = [];

const pad = (): unknown => ({
  index: 0,
  connected: true,
  axes: stick,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })),
});

beforeEach(() => {
  down = [];
  stick = [0, 0];
  now = 0;
  frames = [];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad()] });
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  setPadDeadzone(PAD_DEADZONE_DEFAULT);
  document.body.innerHTML = '<button id="one">One</button><button id="two">Two</button><button id="three">Three</button>';
  poll = createPadNav(document);
});
afterEach(() => {
  setPadDeadzone(PAD_DEADZONE_DEFAULT);
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const tick = (ms = 16): void => {
  now += ms;
  poll(now);
};
const focused = (): string => document.activeElement?.id ?? '';
/** The stick goes to `y` from rest, is held for two frames, and returns. */
const push = (y: number): void => {
  stick = [0, 0];
  tick();
  stick = [0, y];
  tick();
  tick();
  stick = [0, 0];
  tick();
};
/** The focus after one push of the stick to `y`, from the first button. */
const after = (y: number): string => {
  document.getElementById('one')?.focus();
  push(y);
  return focused();
};

describe('the menus and the stick deadzone', () => {
  it('at the default setting a push counts past 0.6, as before', () => {
    expect(after(0.6)).toBe('one');
    expect(after(0.61)).toBe('two');
    expect(after(-0.61)).toBe('three');
  });

  it('a lower setting does not make the menus touchier', () => {
    setPadDeadzone(0.1);
    expect(after(0.5)).toBe('one');
    expect(after(0.61)).toBe('two');
  });

  it('a drift inside a wide deadzone moves nothing, from the moment it is set', () => {
    document.getElementById('one')?.focus();
    tick();
    stick = [0, 0.7];
    setPadDeadzone(0.8);
    for (let i = 0; i < 100; i++) tick();
    expect(focused()).toBe('one');
    push(0.8);
    expect(focused()).toBe('one');
  });

  it('the drifting pad still works: the d-pad, A and a full push', () => {
    setPadDeadzone(0.8);
    document.getElementById('one')?.focus();
    const clicks: string[] = [];
    document.body.addEventListener('click', (e) => clicks.push((e.target as HTMLElement).id));
    stick = [0.7, 0.7];
    tick();
    down = [13];
    tick();
    down = [];
    tick();
    expect(focused()).toBe('two');
    down = [0];
    tick();
    down = [];
    tick();
    expect(clicks).toEqual(['two']);
    push(1);
    expect(focused()).toBe('three');
  });

  it('holds on the two-player hero picker', () => {
    const moves: string[] = [];
    const handlers: PickInputHandlers = {
      move: (_s, dx, dy) => moves.push(`${String(dx)},${String(dy)}`),
      pick: () => undefined,
      cancel: () => undefined,
      random: () => undefined,
      fight: () => undefined,
      escape: () => undefined,
    };
    const off = createPickerInput(handlers);
    const frame = (): void => { frames.shift()?.(); };
    setPadDeadzone(0.8);
    stick = [0.7, 0.7];
    frame();
    expect(moves).toEqual([]);
    stick = [1, 0];
    frame();
    expect(moves).toEqual(['1,0']);
    stick = [0, 0];
    frame();
    setPadDeadzone(PAD_DEADZONE_DEFAULT);
    stick = [0.7, 0];
    frame();
    expect(moves).toEqual(['1,0', '1,0']);
    off();
  });
});
