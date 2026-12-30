// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, getBindings, setBindings } from '../../game/platform/input/bindings';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';
import { fakeStore, flush } from './settings-kit';

let screen: Screen | undefined;
let root: HTMLElement;
beforeEach(() => {
  localStorage.clear();
  setBindings(DEFAULT_BINDINGS);
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
});

const status = (): string => root.querySelector('[role="status"]')?.textContent ?? '';

describe("an action's only key pressed for its alternate", () => {
  it('says the alternate is unchanged, not that the action is now that key', async () => {
    const store = fakeStore();
    screen = keyBindingsScreen(store);
    screen.mount(root);
    await flush();

    btn('bind-slot3-1').click();
    press('Digit9');
    await flush();
    expect(getBindings().slot3).toEqual(['Digit9']);
    expect(btn('bind-slot3-1').textContent).toBe('None');
    expect(status()).toBe('9 is already the key for Tag 1. Its alternate key is unchanged.');
    expect(document.activeElement?.id).toBe('bind-slot3-1');
    expect(store.saved).toHaveLength(0);
  });
});
