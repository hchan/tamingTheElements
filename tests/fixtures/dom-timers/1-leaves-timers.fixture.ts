// @vitest-environment happy-dom
// Run only by tests/repo/dom-timer-guard.test.ts. Ends with real timers still pending, like a card's fade timer.
import { it } from 'vitest';

declare const window: {
  setTimeout(run: () => void, ms: number): unknown;
  setInterval(run: () => void, ms: number): unknown;
  dispatchEvent(event: Event): boolean;
};

it('leaves a timeout and an interval running', () => {
  const touchPage = (): void => {
    window.dispatchEvent(new Event('late'));
  };
  window.setTimeout(touchPage, 50);
  window.setInterval(touchPage, 50);
});
