// @vitest-environment happy-dom
// A gamepad-only player cannot press Escape and every button can be bound, so a capture ends by itself.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPadOverrides, setPadOverrides } from '../../game/platform/input/pad-bindings';
import { padClaimed } from '../../game/platform/input/pad-owner';
import { buttonById as btn } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';

let screen: Screen | undefined;
let root: HTMLElement;
let connected = true;
let down: number[] = [];

beforeEach(async () => {
  vi.useFakeTimers();
  localStorage.clear();
  setPadOverrides({});
  connected = true;
  down = [];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => (connected ? [{ buttons: Array.from({ length: 20 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }] : []),
  });
  root = document.createElement('div');
  document.body.append(root);
  screen = keyBindingsScreen();
  screen.mount(root);
  await vi.dynamicImportSettled();
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  setPadOverrides({});
  vi.useRealTimers();
});

const status = (): string => root.querySelector('.padBindings [role="status"]')?.textContent ?? '';

describe('waiting for a new gamepad button', () => {
  it('says it will give up, then does: nothing changes and the menus get the gamepad back', () => {
    btn('pad-primary').click();
    expect(status()).toContain('wait 8 seconds to cancel');
    vi.advanceTimersByTime(7500);
    expect(padClaimed()).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(padClaimed()).toBe(false);
    expect(status()).toBe('No button pressed. Primary Ability is unchanged.');
    expect(btn('pad-primary').textContent).toBe('A');
    expect(document.activeElement).toBe(btn('pad-primary'));
    expect(getPadOverrides()).toEqual({});
  });

  it('a button pressed in time is still bound', () => {
    btn('pad-primary').click();
    vi.advanceTimersByTime(7000);
    down = [3];
    vi.advanceTimersByTime(100);
    expect(btn('pad-primary').textContent).toBe('Y');
    vi.advanceTimersByTime(8000);
    expect(status()).toBe('Primary Ability is now Y; Trap took its old button.');
  });

  it('does not count down while no gamepad is connected', () => {
    connected = false;
    btn('pad-primary').click();
    vi.advanceTimersByTime(60_000);
    expect(padClaimed()).toBe(true);
    connected = true;
    vi.advanceTimersByTime(8500);
    expect(padClaimed()).toBe(false);
  });
});
