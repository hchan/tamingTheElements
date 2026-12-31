// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BINDINGS, getBindings, setBindings } from '../../game/platform/input/bindings';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';

/** Firefox clicks the focused button on Space's keyup, whatever became of the keydown: only a cancelled keyup stops it. */
let screen: Screen | undefined;

beforeEach(async () => {
  localStorage.clear();
  setBindings(DEFAULT_BINDINGS);
  const root = document.createElement('div');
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
});

/** Releases Space on the focused element; true when the release was cancelled. */
function releaseSpace(): boolean {
  const e = new KeyboardEvent('keyup', { code: 'Space', key: ' ', cancelable: true, bubbles: true });
  (document.activeElement ?? document.body).dispatchEvent(e);
  return e.defaultPrevented;
}

describe('Space pressed while a key is being chosen', () => {
  it('its release does not press the button that was just given Space', () => {
    btn('bind-slot1-1').click();
    press('Space');
    expect(document.activeElement).toBe(btn('bind-slot1-1'));
    expect(releaseSpace()).toBe(true);
  });

  it('its release does not press the offered Move button', () => {
    btn('bind-dash-1').click();
    press('Space');
    expect(document.activeElement?.textContent).toBe('Move Space to Dash');
    expect(releaseSpace()).toBe(true);
    expect(getBindings()).toEqual(DEFAULT_BINDINGS);
  });

  it('only that one release is cancelled', () => {
    btn('bind-dash-1').click();
    press('Space');
    releaseSpace();
    expect(releaseSpace()).toBe(false);
  });

  it('a release lost to a window switch does not swallow the next Space press', () => {
    btn('bind-slot1-1').click();
    press('Space'); // its keyup goes to the other window
    press('Space');
    expect(releaseSpace()).toBe(false);
  });
});
