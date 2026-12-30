// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BINDINGS, setBindings } from '../../game/platform/input/bindings';
import { setPadOverrides } from '../../game/platform/input/pad-bindings';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';

/** A capture that ends without a new key says so: no "Press the new key" left on screen while nothing is listening. */
let screen: Screen;
let root: HTMLElement;

beforeEach(async () => {
  localStorage.clear();
  setBindings(DEFAULT_BINDINGS);
  setPadOverrides({});
  root = document.createElement('div');
  document.body.append(root);
  screen = keyBindingsScreen();
  screen.mount(root);
  await vi.waitFor(() => { expect(document.getElementById('pad-primary')).not.toBeNull(); });
});
afterEach(() => {
  screen.unmount();
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
  setPadOverrides({});
});

const keyStatus = (): string => root.querySelector('.menuStatus')?.textContent ?? '';
const padStatus = (): string => root.querySelector('.padBindings .menuStatus')?.textContent ?? '';

describe('an abandoned capture', () => {
  it('Tab out of a key capture says it was cancelled', () => {
    btn('bind-dash-0').click();
    press('Tab');
    expect(keyStatus()).toBe('Cancelled.');
  });

  it('a gamepad capture or reset ends the key capture and says so', () => {
    btn('bind-dash-0').click();
    btn('pad-primary').click();
    expect(keyStatus()).toBe('Cancelled.');
    btn('bind-dash-0').click();
    btn('resetPadBindings').click();
    expect(keyStatus()).toBe('Cancelled.');
  });

  it('Tab out of a gamepad capture says it was cancelled', () => {
    btn('pad-primary').click();
    press('Tab');
    expect(padStatus()).toBe('Cancelled.');
  });

  it('a key capture or layout button ends the gamepad capture and says so', () => {
    btn('pad-primary').click();
    btn('bind-dash-0').click();
    expect(padStatus()).toBe('Cancelled.');
    btn('pad-primary').click();
    btn('resetBindings').click();
    expect(padStatus()).toBe('Cancelled.');
  });
});

describe('a refused modifier or browser key', () => {
  it.each([
    ['ShiftLeft', 'Left Shift'],
    ['ControlRight', 'Right Control'],
    ['AltLeft', 'Left Alt'],
    ['MetaLeft', 'Left Command/Windows'],
    ['CapsLock', 'Caps Lock'],
    ['ContextMenu', 'Context Menu'],
    ['BrowserRefresh', 'Browser Refresh'],
  ])('%s is named in words', (code, words) => {
    btn('bind-dash-0').click();
    press(code);
    expect(keyStatus()).toBe(`${words} cannot be used. Press another key, or Escape to cancel.`);
  });
});
