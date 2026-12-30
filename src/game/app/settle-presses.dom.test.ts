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

describe('settlePresses, Space in Firefox', () => {
  // Firefox clicks on Space's keyup and takes no notice of a cancelled keydown; only a cancelled keyup stops it.
  const down = (b: HTMLElement, repeat = false): void => { key(b, ' ', repeat); };
  const up = (b: HTMLElement): void => {
    if (b.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', cancelable: true }))) b.click();
  };
  function counted(): { button: HTMLButtonElement; clicks: () => number } {
    const button = settled();
    let n = 0;
    button.addEventListener('click', () => { n++; });
    return { button, clicks: () => n };
  }

  it('does not click when a Space held since before the screen is let go', () => {
    const { button, clicks } = counted();
    now += 900;
    up(button);
    down(button, true);
    up(button);
    expect(clicks()).toBe(0);
  });

  it('does not click however long Space is mashed', () => {
    const { button, clicks } = counted();
    for (let i = 0; i < 5; i++) {
      now += 300;
      down(button);
      up(button);
    }
    expect(clicks()).toBe(0);
  });

  it('clicks once for a press after the rest, held or not', () => {
    const { button, clicks } = counted();
    now += 500;
    down(button);
    down(button, true);
    up(button);
    expect(clicks()).toBe(1);
  });

  it('forgets a press when the button is set resting again', () => {
    const { button, clicks } = counted();
    now += 500;
    down(button);
    settlePresses(button);
    up(button);
    expect(clicks()).toBe(0);
  });
});
