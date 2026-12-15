// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newEmptyState } from '@core/menu-index';
import { DEFAULT_BINDINGS, setBindings } from '../../game/platform/input/bindings';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';
import { fakeStore } from './settings-kit';

let screen: Screen | undefined;
let root: HTMLElement;
const custom = { ...DEFAULT_BINDINGS, capture: ['KeyQ'] };
const flush = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(() => {
  localStorage.clear();
  setBindings(custom);
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => {
  screen?.unmount();
  screen = undefined;
  document.body.replaceChildren();
  setBindings(DEFAULT_BINDINGS);
});

describe('keyBindingsScreen with a store starts from the bindings in use, not the localStorage mirror', () => {
  it('shows the in-use custom key when the mirror is empty', () => {
    screen = keyBindingsScreen(fakeStore({ ...newEmptyState(), keyBindings: { capture: ['KeyQ'] } }));
    screen.mount(root);
    expect(btn('bind-capture-0').textContent).toBe('Q');
  });

  it('rebinding another action keeps the custom key in the saved keyBindings', async () => {
    const store = fakeStore({ ...newEmptyState(), keyBindings: { capture: ['KeyQ'] } });
    screen = keyBindingsScreen(store);
    screen.mount(root);
    btn('bind-dash-0').click();
    press('KeyG');
    await flush();
    const saved = store.saved.at(-1);
    expect(saved?.keyBindings?.['capture']).toEqual(['KeyQ']);
    expect(saved?.keyBindings?.['dash']?.[0]).toBe('KeyG');
  });
});
