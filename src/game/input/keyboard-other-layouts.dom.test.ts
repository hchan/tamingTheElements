// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { KeyboardAgent } from './keyboard-agent';

/**
 * Bindings are physical keys, but the browser reacts to what a key types: Firefox opens Quick Find on `/` and `'`, which other
 * layouts print on fight keys (AZERTY 4, Swiss and Spanish Minus), and a numpad key with Num Lock off scrolls the page.
 */
let detach: (() => void) | undefined;
beforeEach(() => {
  detach = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true }).attach(window);
});
afterEach(() => {
  detach?.();
  document.body.replaceChildren();
});

function down(code: string, key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body): boolean {
  const e = new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e.defaultPrevented;
}

describe('a fight key that types a Quick Find character on another layout', () => {
  it.each([
    ['French AZERTY weather key', 'Digit4', "'"],
    ['Swiss and Spanish element key', 'Minus', "'"],
  ])('is kept from the browser: %s', (_name, code, key) => {
    expect(down(code, key)).toBe(true);
  });

  it('is left to the browser with Ctrl, in a text field, or when no action has it', () => {
    expect(down('Digit4', "'", { ctrlKey: true })).toBe(false);
    const field = document.createElement('input');
    document.body.append(field);
    expect(down('Digit4', "'", {}, field)).toBe(false);
    expect(down('KeyM', "'")).toBe(false);
  });

  it('leaves the same key alone on a US keyboard', () => {
    expect(down('Digit4', '4')).toBe(false);
  });
});

describe('a bound numpad key with Num Lock off', () => {
  it('does not scroll the page under the fight', () => {
    detach?.();
    const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true });
    agent.setBindings({ ...agent.currentBindings(), slot1: ['Numpad8'] });
    detach = agent.attach(window);
    expect(down('Numpad8', 'ArrowUp')).toBe(true);
    expect(down('Numpad2', 'ArrowDown')).toBe(false); // bound to nothing: the browser's
  });
});
