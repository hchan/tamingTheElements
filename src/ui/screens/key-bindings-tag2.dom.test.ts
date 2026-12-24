// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SaveV2 } from '@core/menu-index';
import { DEFAULT_BINDINGS, bindingsToSave, getBindings, setBindings } from '../../game/platform/input/bindings';
import { buttonById as btn, keydownOnWindow as press } from '../dom-nav-kit';
import { keyBindingsScreen } from './key-bindings';
import type { Screen } from './screen';
import { fakeStore, flush } from './settings-kit';

// Moved from the a11y-features e2e "rebind, detect a conflict, persist, reach the battle, then reset", on the Tag 2 action:
// status wording, the Move button name, what the save holds after each step, reserved keys, and Reset clearing the field.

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

describe('Tag 2 rebinding journey (DOM)', () => {
  it('rebinds, names the conflict, moves the key, saves both, refuses reserved keys, and resets', async () => {
    const store = fakeStore();
    screen = keyBindingsScreen(store);
    screen.mount(root);
    await flush();
    const last = (): SaveV2 => store.saved[store.saved.length - 1] as SaveV2;

    // A free key rebinds Tag 2 and is saved.
    btn('bind-slot4-0').click();
    expect(btn('bind-slot4-0').textContent).toBe('Press a key...');
    press('KeyG');
    expect(btn('bind-slot4-0').textContent).toBe('G');
    expect(status()).toContain('Tag 2 is now G');
    await flush();
    expect(last().keyBindings?.['slot4']).toEqual(['KeyG']);

    // A key owned by another action is a conflict: nothing changes until Move is pressed.
    btn('bind-slot4-1').click();
    press('KeyW');
    expect(status()).toContain('W is already used by Move Up');
    expect(getBindings().up).toEqual(DEFAULT_BINDINGS.up);
    const move = [...root.querySelectorAll('button')].find((b) => b.textContent === 'Move W to Tag 2' || b.getAttribute('aria-label') === 'Move W to Tag 2');
    expect(move).toBeDefined();
    move?.click();
    expect(btn('bind-slot4-1').textContent).toBe('W');
    await flush();
    expect(last().keyBindings).toMatchObject({ slot4: ['KeyG', 'KeyW'], up: ['ArrowUp'] });

    // Reserved keys are refused (Tab leaves capture), Escape cancels; Tag 1 keeps its default 9.
    btn('bind-slot3-0').click();
    press('Tab');
    expect(btn('bind-slot3-0').textContent).toBe('9');
    btn('bind-slot3-0').click();
    press('Escape');
    expect(btn('bind-slot3-0').textContent).toBe('9');

    // Reset to defaults removes the saved field again.
    btn('resetBindings').click();
    expect(btn('bind-slot4-0').textContent).toBe('0');
    await flush();
    expect('keyBindings' in last()).toBe(false);
    expect(bindingsToSave(getBindings())).toBeUndefined();
  });
});
