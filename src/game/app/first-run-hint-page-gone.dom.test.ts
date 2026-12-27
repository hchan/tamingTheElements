// @vitest-environment happy-dom
// A page (or a test's DOM) can be gone before the card's timers fire; each one then does nothing. An unhandled
// "window is not defined" from the fade timer failed a deploy's coverage job although every test had passed.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FIRST_RUN_MS, FIRST_RUN_REMOVE_MS, IDLE_POLL_MS, ROUND_OVER_EVENT, firstRunHint, whenIdle } from './first-run-hint';
import { memory } from './first-run-hint-kit';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const pageGone = (): void => {
  vi.stubGlobal('window', undefined);
};

it('the fade timer does nothing once the page is gone', () => {
  const card = firstRunHint(memory());
  pageGone();
  expect(() => vi.advanceTimersByTime(FIRST_RUN_MS)).not.toThrow();
  expect(card?.classList.contains('firstRunFade')).toBe(false);
});

it('the removal timer does nothing once the page is gone', () => {
  const card = firstRunHint(memory());
  window.dispatchEvent(new Event(ROUND_OVER_EVENT));
  expect(card?.classList.contains('firstRunFade')).toBe(true);
  pageGone();
  expect(() => vi.advanceTimersByTime(FIRST_RUN_REMOVE_MS)).not.toThrow();
});

it('the busy poll and the idle poll stop once the page is gone', () => {
  const busy = vi.fn(() => false);
  const blocked = vi.fn(() => true);
  firstRunHint(memory(), FIRST_RUN_MS, (go) => { go(busy); });
  whenIdle(blocked, vi.fn());
  pageGone();
  blocked.mockClear();
  expect(() => vi.advanceTimersByTime(IDLE_POLL_MS * 3)).not.toThrow();
  expect([busy.mock.calls.length, blocked.mock.calls.length]).toEqual([0, 0]);
});
