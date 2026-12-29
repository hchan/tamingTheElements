// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { firstRunHint, firstRunSeen } from './first-run-hint';
import { memory } from './first-run-hint-kit';

afterEach(() => { document.body.replaceChildren(); });

/** Shows the card on a fresh store, sends one event, and says whether the card then began to leave. */
function leavesAfter(e: Event): boolean {
  const store = memory();
  const card = firstRunHint(store, 1_000_000);
  document.body.append(card as HTMLElement);
  document.body.dispatchEvent(e);
  const left = card?.classList.contains('firstRunFade') === true;
  expect(firstRunSeen(store)).toBe(left);
  card?.querySelector('button')?.click();
  return left;
}
const key = (init: KeyboardEventInit): KeyboardEvent => new KeyboardEvent('keydown', { bubbles: true, ...init });
const press = (button: number): PointerEvent => new PointerEvent('pointerdown', { bubbles: true, button });

describe('the first-fight card and presses meant for the browser', () => {
  it.each([
    ['Ctrl+C', { key: 'c', code: 'KeyC', ctrlKey: true }],
    ['Command+R', { key: 'r', code: 'KeyR', metaKey: true }],
    ['Alt+Left', { key: 'ArrowLeft', code: 'ArrowLeft', altKey: true }],
  ])('stays after %s', (_name, init) => { expect(leavesAfter(key(init))).toBe(false); });

  it.each([['middle', 1], ['right', 2]])('stays after a %s click', (_name, button) => { expect(leavesAfter(press(button))).toBe(false); });

  it('still leaves at a real move and a left click', () => {
    expect(leavesAfter(key({ key: 'd', code: 'KeyD' }))).toBe(true);
    expect(leavesAfter(press(0))).toBe(true);
  });
});
