// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BINDINGS, setBindings } from '../platform/input/bindings';
import { DEFAULT_PICK } from './arcade-pick';
import { mountJoinIn } from './join-in-screen';

/** A friend joins with the key marked J whatever the keyboard types with it (Russian, Greek, Hebrew, an input method). */
let host: HTMLElement;
let off: () => void;
beforeEach(() => {
  setBindings(DEFAULT_BINDINGS);
  host = document.createElement('div');
  off = mountJoinIn(host, [DEFAULT_PICK.player], (h) => h, vi.fn());
});
afterEach(() => {
  off();
});

const press = (key: string, code: string): void => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, code, cancelable: true }));
};
const picking = (): boolean => host.textContent.includes('Pick your hero');

describe('join-in on a keyboard that does not type Latin letters', () => {
  it.each([
    ['Russian', 'о'],
    ['Greek', 'ξ'],
    ['Hebrew', 'ח'],
    ['an input method', 'Process'],
  ])('the J key joins: %s', (_name, key) => {
    press(key, 'KeyJ');
    expect(picking()).toBe(true);
  });

  it('another key does not join', () => {
    press('л', 'KeyK');
    expect(picking()).toBe(false);
  });

  it('a Latin layout goes by the printed letter, wherever it sits (Dvorak)', () => {
    press('h', 'KeyJ');
    expect(picking()).toBe(false);
    // Not KeyC, where Dvorak has J: that is Player 1's Snag key (join-in-other-layout.dom.test.ts).
    press('j', 'KeyN');
    expect(picking()).toBe(true);
  });
});
