// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BINDINGS, getBindings, setBindings } from '../../game/platform/input/bindings';
import { getPadOverrides, setPadOverrides } from '../../game/platform/input/pad-bindings';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';

/** A browser or system shortcut pressed while a capture is open is not the player's new key. */
let screen: Screen | undefined;
let root: HTMLElement;

beforeEach(async () => {
  localStorage.clear();
  setBindings(DEFAULT_BINDINGS);
  setPadOverrides({});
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
  setBindings(DEFAULT_BINDINGS);
  setPadOverrides({});
});

function chord(code: string, modifier: 'ctrlKey' | 'metaKey' | 'altKey'): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { code, [modifier]: true, cancelable: true, bubbles: true });
  window.dispatchEvent(e);
  return e;
}

describe.each(['ctrlKey', 'metaKey', 'altKey'] as const)('a %s shortcut during a capture', (modifier) => {
  // L is free (it would be bound at once), Backspace clears an alternate.
  it.each(['KeyL', 'Backspace'])('%s is left to the browser and the capture stays open', (code) => {
    btn('bind-dash-1').click();
    const e = chord(code, modifier);
    expect(e.defaultPrevented).toBe(false);
    expect(getBindings()).toEqual(DEFAULT_BINDINGS);
    expect(btn('bind-dash-1').textContent).toBe('Press a key...');
    press('KeyL');
    expect(getBindings().dash).toEqual(['KeyE', 'KeyL']);
  });

  it('is left to the browser while a gamepad button is being captured', () => {
    btn('pad-primary').click();
    expect(chord('KeyR', modifier).defaultPrevented).toBe(false);
    expect(btn('pad-primary').textContent).toBe('Press a button...');
    expect(getPadOverrides()).toEqual({});
  });
});

describe('a modifier key alone', () => {
  it('is still refused in words', () => {
    btn('bind-dash-0').click();
    expect(chord('ControlLeft', 'ctrlKey').defaultPrevented).toBe(true);
    expect(root.querySelector('.menuStatus')?.textContent).toContain('cannot be used');
  });
});
