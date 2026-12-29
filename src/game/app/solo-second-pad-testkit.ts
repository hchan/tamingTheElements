/**
 * The set-up of the solo second gamepad tests: fake pads, the real menu keys, join screen and fight input. The test file
 * fakes the views (`vi.mock`) before it imports this.
 */
import { vi } from 'vitest';
import { type ObservationView, type RenderView, type SimWorld } from '@core/index';
import { createPadNav, installPadNav } from '@ui/pad-nav';
import { forgetJoinedPad } from '../platform/input/pad-join';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { resetPadUsed } from '../platform/input/pad-used';
import { mountArenaInput } from '../scenes/arena-input';
import { DEFAULT_PICK } from './arcade-pick';
import { JOIN_IN_ID, mountJoinIn } from './join-in-screen';

export const A = 0;
export const X = 2;
export const RB = 5;
export const START = 9;
export const DOWN = 13;
export const RIGHT = 15;

export interface FakePad { index: number; id: string; connected: boolean; axes: number[]; buttons: { pressed: boolean; value: number }[] }
export const fakePad = (index: number): FakePad => ({ index, id: `pad ${String(index)}`, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
export const rig: { pads: (FakePad | null)[] } = { pads: [] };
export const hold = (n: number, button: number, on: boolean): void => {
  const b = rig.pads[n]?.buttons[button];
  if (!b) throw new Error('no such button');
  b.pressed = on;
  b.value = on ? 1 : 0;
};
export const frame = (): void => { vi.advanceTimersByTime(20); };
export const cleanups: (() => void)[] = [];
export const teardown = (): void => { for (const off of cleanups.splice(0).reverse()) off(); };

/** The menu keys over the page as it is now, polling every frame as in the app. */
export function menuKeys(): { press: (pad: number, button: number) => void; focused: () => string } {
  const poll = createPadNav(document);
  let now = 0;
  const tick = (): void => { poll((now += 20)); };
  tick();
  return {
    press: (pad, button) => {
      hold(pad, button, true);
      tick();
      hold(pad, button, false);
      tick();
      tick();
    },
    focused: () => document.activeElement?.id ?? '',
  };
}
export const MENU = '<a id="one" href="#a">One</a><button id="two">Two</button><button id="three">Three</button>';

export function fight(mode: 'solo' | 'local2' | 'online' = 'solo'): ReturnType<typeof mountArenaInput> & { toggles: () => number } {
  let toggles = 0;
  const offs: (() => void)[] = [];
  const input = mountArenaInput({
    scene: {} as never,
    launch: (mode === 'local2' ? { local2: true } : {}) as never,
    world: { state: { arcade: new Int32Array(1), world: [0] } } as unknown as SimWorld,
    view: { actionBar: () => ({ tick: 0 }) } as unknown as RenderView,
    arcade: true, online: mode === 'online',
    swapNotice: () => undefined, audio: () => undefined, togglePause: () => { toggles++; }, cheat: () => undefined,
    clicks: [], cleanups: offs,
  });
  cleanups.push(() => { for (const off of offs.splice(0)) off(); });
  input.keyboard.pollPad();
  input.second?.pollPad();
  return { ...input, toggles: () => toggles };
}
export const sees = (agent: { observe(v: ObservationView): number } | undefined): number => agent?.observe({} as ObservationView) ?? -1;
/** The next tick, with the button up: a fight ticks between two presses, and the press queue shows the release first. */
const letGo = (f: ReturnType<typeof fight>): void => { sees(f.keyboard); sees(f.second); };
/** Holds a button through one fight frame and says what Player 1's (or 2's) command was, then lets go. */
export function tapInFight(f: ReturnType<typeof fight>, pad: number, button: number): { one: number; two: number } {
  hold(pad, button, true);
  f.keyboard.pollPad();
  f.second?.pollPad();
  const out = { one: sees(f.keyboard), two: sees(f.second) };
  hold(pad, button, false);
  f.keyboard.pollPad();
  f.second?.pollPad();
  letGo(f);
  frame();
  return out;
}

/** The fight's "a friend may join" offer. */
export function join(): () => HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  const off = mountJoinIn(host, [DEFAULT_PICK.player, DEFAULT_PICK.enemy], (h) => h, vi.fn(), 'fight');
  cleanups.push(() => { off(); host.remove(); });
  return () => host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`) ?? document.createElement('div');
}
export function menuKey(): void {
  const off = installPadNav(document);
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
  off();
}
export const picking = (root: HTMLElement): boolean => root.textContent.includes('Pick your hero');

/** A Player 1 key pressed and let go in the fight, then long enough for the keys to be idle. */
export function keyInFight(f: ReturnType<typeof fight>): number {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd' }));
  f.keyboard.pollPad();
  const out = sees(f.keyboard);
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd' }));
  letGo(f);
  vi.advanceTimersByTime(1100);
  return out;
}
/** Presses Start on a pad for one fight frame, the join screen's included, and lets go. */
export function startInFight(f: ReturnType<typeof fight>, pad: number): void {
  hold(pad, START, true);
  f.keyboard.pollPad();
  frame();
  hold(pad, START, false);
  f.keyboard.pollPad();
  frame();
}
export const push = (n: number, x: number): void => {
  const p = rig.pads[n];
  if (p) p.axes = [x, 0, 0, 0];
};
export const unplugged = (index: number): void => {
  window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: { index } }));
};

/** Call before each test: two idle pads, and nothing remembered. */
export function setUpRig(count = 2): void {
  vi.useFakeTimers();
  rig.pads = Array.from({ length: count }, (_, i) => fakePad(i));
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => rig.pads });
  resetPadUsed();
  forgetJoinedPad();
  setPadOverrides({});
  setBindings(DEFAULT_BINDINGS);
}
export function tearDownRig(): void {
  teardown();
  vi.useRealTimers();
  document.body.replaceChildren();
}
