// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, getBindings, parseBindings, setBindings } from '../../game/platform/input/bindings';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';

/** A key the browser cannot name, or one that moves the browser off the page, is not taken as a game key. */
let screen: Screen | undefined;
let root: HTMLElement;

beforeEach(() => {
  localStorage.clear();
  setBindings(DEFAULT_BINDINGS);
  root = document.createElement('div');
  document.body.append(root);
  screen = keyBindingsScreen();
  screen.mount(root);
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
});

const status = (): string => root.querySelector('.menuStatus')?.textContent ?? '';

describe('a key that cannot be a game key', () => {
  it.each(['Unidentified', 'BrowserBack', 'BrowserRefresh', 'BrowserHome'])('%s is refused and the capture stays open', (code) => {
    btn('bind-dash-0').click();
    press(code);
    expect(getBindings()).toEqual(DEFAULT_BINDINGS);
    expect(status()).toContain('cannot be used');
    expect(status()).not.toContain('Unidentified');
    press('Escape');
    expect(status()).toBe('Cancelled.');
  });

  it('is dropped from a save that already holds one', () => {
    expect(parseBindings({ _v: ['2'], dash: ['Unidentified'] }).dash).toEqual(DEFAULT_BINDINGS.dash);
  });

  it('a key with no code says so without a blank name', () => {
    btn('bind-dash-0').click();
    press('');
    expect(status()).toMatch(/^That key cannot be used/);
  });
});
