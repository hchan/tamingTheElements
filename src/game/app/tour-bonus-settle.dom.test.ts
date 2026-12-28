// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tourBonus } from './tour-bonus';

/** The Bonus Stage is played by pressing fast, so a press already on its way must not answer the result card. */
let now = 0;
beforeEach(() => {
  now = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Smashes every target, then returns the result card's Continue. */
function finishStage(): HTMLButtonElement {
  const stage = tourBonus(3, undefined, {
    show: (card) => { document.body.replaceChildren(card); },
    ended: () => undefined,
    next: () => undefined,
  });
  document.body.append(stage.view);
  for (const t of stage.view.querySelectorAll<HTMLButtonElement>('.bonusTarget')) t.click();
  stage.stop();
  const button = document.querySelector<HTMLButtonElement>('#bonusContinue');
  if (!button) throw new Error('no result card');
  return button;
}

/** True when the browser would not turn this key press into a click. */
function blocked(button: HTMLButtonElement, key: string): boolean {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  button.dispatchEvent(e);
  return e.defaultPrevented;
}

describe('the Bonus Stage result card', () => {
  it('ignores Enter and Space until the mashing stops', () => {
    const button = finishStage();
    now += 120;
    expect(blocked(button, 'Enter')).toBe(true);
    now += 400;
    expect(blocked(button, ' ')).toBe(true);
    now += 400;
    expect(blocked(button, 'Enter')).toBe(true);
    now += 500;
    expect(blocked(button, 'Enter')).toBe(false);
  });

  it('takes a press made after a moment, and never holds back Tab', () => {
    const button = finishStage();
    expect(blocked(button, 'Tab')).toBe(false);
    now += 600;
    expect(blocked(button, ' ')).toBe(false);
  });
});
