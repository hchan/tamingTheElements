// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPadNav } from '@ui/pad-nav';
import { tourBonus } from './tour-bonus';

/** The Bonus Stage is played by pressing fast, so a press already on its way must not answer the result card. */
let now = 0;
const cleanups: (() => void)[] = [];
beforeEach(() => {
  now = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
  for (const off of cleanups.splice(0)) off();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Smashes every target, then returns the result card's Continue. */
function finishStage(next: () => void = () => undefined): HTMLButtonElement {
  const stage = tourBonus(3, undefined, {
    show: (card) => { document.body.replaceChildren(card); },
    ended: () => undefined,
    next,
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

/** The result card with a gamepad on the menus. A and B act on release, `afterMs` after the last one. */
function padOnCard(): { tap: (button: number, afterMs: number) => void; left: () => number; continued: () => number; drift: (x: number) => void } {
  let down: number[] = [];
  const axes = [0, 0];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  const poll = createPadNav(document);
  const tick = (ms: number): void => {
    now += ms;
    poll(now);
  };
  let continued = 0;
  let left = 0;
  // As the World Tour screen listens: an Escape nobody handled leaves for the menu.
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !e.defaultPrevented) left++;
  };
  tick(0);
  finishStage(() => { continued++; });
  document.addEventListener('keydown', onKey);
  cleanups.push(() => { document.removeEventListener('keydown', onKey); });
  return {
    tap: (button, afterMs) => {
      down = [button];
      tick(afterMs - 16);
      down = [];
      tick(16);
    },
    left: () => left,
    continued: () => continued,
    drift: (x) => { axes[0] = x; },
  };
}

describe('the Bonus Stage result card and a gamepad', () => {
  it('ignores A until the mashing stops, then takes the first press', () => {
    const pad = padOnCard();
    for (let i = 0; i < 12; i++) pad.tap(0, 120);
    pad.tap(0, 400);
    expect(pad.continued()).toBe(0);
    pad.tap(0, 600);
    expect(pad.continued()).toBe(1);
  });

  it('a mashed B does not leave for the menu either', () => {
    const pad = padOnCard();
    pad.tap(1, 120);
    pad.tap(1, 120);
    expect(pad.left()).toBe(0);
    pad.tap(1, 600);
    expect(pad.left()).toBe(1);
  });

  it('a drifting stick does not hold the card back', () => {
    const pad = padOnCard();
    pad.drift(0.9);
    pad.tap(0, 600);
    expect(pad.continued()).toBe(1);
  });
});
