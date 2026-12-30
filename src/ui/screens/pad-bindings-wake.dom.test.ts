// @vitest-environment happy-dom
// The capture's own words: "Connect one and press any button on it, then press the new button". The wake press is not the answer.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPadOverrides, setPadOverrides } from '../../game/platform/input/pad-bindings';
import { buttonById as btn } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';

let screen: Screen | undefined;
let pads: ({ index: number; down: number[] } | null)[] = [];

const list = (): unknown[] =>
  pads.map((p) => p && { index: p.index, connected: true, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: p.down.includes(i), value: 0 })) });
const poll = (): void => { vi.advanceTimersByTime(100); };

async function mount(): Promise<void> {
  const root = document.createElement('div');
  document.body.append(root);
  screen = keyBindingsScreen();
  screen.mount(root);
  await vi.dynamicImportSettled();
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  setPadOverrides({});
  pads = [];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: list });
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  setPadOverrides({});
  vi.useRealTimers();
});

/** The press that makes a pad appear binds nothing; let go, the next press does. */
function wakeThenPress(slot: number): void {
  pads[slot] = { index: slot, down: [0] };
  poll();
  expect(getPadOverrides()).toEqual({});
  pads[slot] = { index: slot, down: [] };
  poll();
  pads[slot] = { index: slot, down: [3] };
  poll();
  expect(btn('pad-primary').textContent).toBe('Y');
}

describe('a gamepad that appears while a new button is awaited', () => {
  it('connected for the first time: its wake press is not bound', async () => {
    await mount();
    btn('pad-primary').click();
    wakeThenPress(0);
  });

  it('pulled out and plugged back: its wake press is not bound', async () => {
    pads = [{ index: 0, down: [] }];
    await mount();
    btn('pad-primary').click();
    poll();
    pads = [null];
    poll();
    wakeThenPress(0);
  });

  it('a second pad beside the first: its wake press is not bound', async () => {
    pads = [{ index: 0, down: [] }];
    await mount();
    btn('pad-primary').click();
    poll();
    wakeThenPress(1);
  });
});
