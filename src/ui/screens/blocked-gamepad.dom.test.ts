/** A page framed without permission for gamepads: `getGamepads` throws. The pick screens must still open. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { create } from './pick-input';

const real = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
beforeEach(() => {
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => {
      throw new DOMException('Access to the feature "gamepad" is disallowed.', 'SecurityError');
    },
  });
});
afterEach(() => {
  if (real) Object.defineProperty(navigator, 'getGamepads', real);
  else Reflect.deleteProperty(navigator, 'getGamepads');
});

const nothing = (): void => undefined;

describe('a browser that refuses the gamepad', () => {
  it('still sets up the hero pick keys', () => {
    expect(() => {
      create({ move: nothing, pick: nothing, cancel: nothing, random: nothing, fight: nothing, escape: nothing })();
    }).not.toThrow();
  });
});
