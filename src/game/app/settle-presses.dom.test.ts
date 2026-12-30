import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAD_PRESS_EVENT } from '@ui/pad-nav';
import { settlePresses } from './settle-presses';

let now = 0;
beforeEach(() => {
  now = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => { vi.restoreAllMocks(); });

function settled(): HTMLButtonElement {
  const button = document.createElement('button');
  settlePresses(button);
  return button;
}
/** True when the press was let through to the button. */
const key = (button: HTMLElement, k: string, repeat = false): boolean =>
  button.dispatchEvent(new KeyboardEvent('keydown', { key: k, repeat, cancelable: true }));
const pad = (button: HTMLElement): boolean => button.dispatchEvent(new Event(PAD_PRESS_EVENT, { cancelable: true }));

describe('settlePresses', () => {
  it.each([
    ['Enter', (b: HTMLElement) => key(b, 'Enter')],
    ['Space', (b: HTMLElement) => key(b, ' ')],
    ['a pad button', pad],
  ])('refuses %s already on the way', (_name, press) => {
    const button = settled();
    now += 499;
    expect(press(button)).toBe(false);
  });

  it('listens after half a second of rest', () => {
    const button = settled();
    now += 500;
    expect(key(button, 'Enter')).toBe(true);
  });

  it('starts the rest again at each refused press, so mashing never answers', () => {
    const button = settled();
    for (let i = 0; i < 5; i++) {
      now += 300;
      expect(key(button, 'Enter')).toBe(false);
    }
    now += 500;
    expect(pad(button)).toBe(true);
  });

  it('leaves other keys alone', () => {
    expect(key(settled(), 'Tab')).toBe(true);
  });

  it('refuses a key held since before the screen, however late its first repeat comes', () => {
    const button = settled();
    now += 900;
    expect(key(button, 'Enter', true)).toBe(false);
    now += 500;
    expect(key(button, 'Enter')).toBe(true);
  });
});
