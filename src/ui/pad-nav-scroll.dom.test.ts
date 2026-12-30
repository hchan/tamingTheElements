// @vitest-environment happy-dom
// A long page (the Guide) with its only control far from the text: the d-pad must show all of it, not jump past or stay put.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPadNav } from './pad-nav';

const VIEW = 700;
let height = 3000;
let top = 0;
let down: number[] = [];
let now = 0;
let poll: (nowMs: number) => boolean;

/** A control `at` px down the page. */
function control(id: string, at: number): HTMLButtonElement {
  const b = document.createElement('button');
  b.id = id;
  b.getBoundingClientRect = () => ({ top: at - top, bottom: at - top + 40 }) as DOMRect;
  b.scrollIntoView = () => {
    if (at < top) top = at;
    else if (at + 40 > top + VIEW) top = at + 40 - VIEW;
  };
  document.body.append(b);
  return b;
}

function press(button: number): void {
  for (const held of [[button], [], []]) {
    down = held;
    poll((now += 20));
  }
}

beforeEach(() => {
  height = 3000;
  top = 0;
  down = [];
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: VIEW });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => top });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => height });
  vi.spyOn(window, 'scrollBy').mockImplementation((_x?: number | ScrollToOptions, y?: number) => {
    top = Math.max(0, Math.min(height - VIEW, top + (y ?? 0)));
  });
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  poll = createPadNav(document);
  poll((now += 20));
});
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const DOWN = 13;
const UP = 12;
const focused = (): string => document.activeElement?.id ?? '';

/** Presses until the view stops short of nothing: every step is checked to overlap the one before. */
function walk(button: number, presses: number): number[] {
  const tops = [top];
  for (let i = 0; i < presses; i++) {
    press(button);
    expect(Math.abs(top - (tops.at(-1) ?? 0))).toBeLessThanOrEqual(VIEW);
    tops.push(top);
  }
  return tops;
}

describe('d-pad on a page longer than the window', () => {
  it('with one control at the top, Down scrolls to the end and Up scrolls back', () => {
    control('back', 100).focus();
    expect(Math.max(...walk(DOWN, 5))).toBe(height - VIEW);
    expect(walk(UP, 5).at(-1)).toBe(0);
    expect(focused()).toBe('back');
  });

  it('does not jump past the text to a control far below', () => {
    control('first', 100).focus();
    control('last', 2900);
    walk(DOWN, 5);
    expect(focused()).toBe('last');
  });

  it('moves focus as before between controls that are close, and LB and RB still jump', () => {
    control('first', 100).focus();
    control('second', 300);
    control('far', 2900);
    press(DOWN);
    expect([focused(), top]).toEqual(['second', 0]);
    press(5);
    expect(focused()).toBe('far');
  });

  it('wraps to the first control once the end of the page is on screen', () => {
    height = VIEW;
    control('first', 100);
    control('last', 600).focus();
    press(DOWN);
    expect(focused()).toBe('first');
  });
});
