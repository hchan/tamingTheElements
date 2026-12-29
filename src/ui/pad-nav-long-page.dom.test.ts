// @vitest-environment happy-dom
// A long page with few controls (Help > Guide: only Back, at the very end) has to be readable with a gamepad alone.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createPadNav } from './pad-nav';
import { guideContent } from './screens/guide';

const UP = 12;
const DOWN = 13;
const VIEW = 720;
const PAGE = 3000;
const BACK_AT = PAGE - 60;

let down: number[] = [];
let now = 0;
let scrolled = 0;
let poll: (nowMs: number) => void;

const tick = (): void => {
  now += 16;
  poll(now);
};
const press = (button: number): void => {
  down = [button];
  tick();
  down = [];
  tick();
};
const to = (y: number): void => {
  scrolled = Math.max(0, Math.min(PAGE - VIEW, y));
};

beforeEach(() => {
  down = [];
  now = 0;
  scrolled = 0;
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  // happy-dom lays nothing out: a 3000px page in a 720px window, with Back at its end.
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: VIEW });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrolled });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: PAGE });
  window.scrollBy = ((o: ScrollToOptions) => { to(scrolled + (o.top ?? 0)); }) as typeof window.scrollBy;
  guideContent().mount(document.body);
  const back = document.querySelector<HTMLElement>('.guideBack') as HTMLElement;
  back.getBoundingClientRect = () => ({ top: BACK_AT - scrolled, bottom: BACK_AT + 40 - scrolled }) as DOMRect;
  // As `block: 'nearest'`: a control already in the window does not move the page.
  back.scrollIntoView = () => {
    if (BACK_AT < scrolled || BACK_AT + 40 > scrolled + VIEW) to(BACK_AT + 40 - VIEW);
  };
  poll = createPadNav(document);
  tick();
});
afterEach(() => {
  document.body.replaceChildren();
});

/** Presses until the page reaches `end` (at most 20), noting where each press left it. */
const walk = (button: number, end: number): number[] => {
  const seen = [scrolled];
  for (let i = 0; i < 20 && scrolled !== end; i++) {
    press(button);
    seen.push(scrolled);
  }
  return seen;
};
const biggestJump = (seen: readonly number[]): number => Math.max(...seen.slice(1).map((y, i) => Math.abs(y - (seen[i] ?? 0))));

describe('a long page by gamepad', () => {
  it('reads the whole Guide down to Back and up to the top again, never skipping a screenful', () => {
    const downward = walk(DOWN, PAGE - VIEW);
    expect(biggestJump(downward)).toBeLessThan(VIEW);
    expect(scrolled).toBe(PAGE - VIEW);
    expect(document.activeElement?.className).toContain('guideBack');
    const upward = walk(UP, 0);
    expect(biggestJump(upward)).toBeLessThan(VIEW);
    expect(scrolled).toBe(0);
  });
});
