// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { firstRunHint, firstRunSeen } from './first-run-hint';
import { memory } from './first-run-hint-kit';
import { PAUSE_OVERLAY_ID } from '../a11y/pause-dialog';

/** A key or a click sends the first-fight card away; a gamepad player's first button or stick push does the same. */
let down: number[] = [];
let stick = 0;
const pad = (): unknown => ({ index: 0, connected: true, axes: [stick, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })) });
const before = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');

beforeEach(() => {
  down = [];
  stick = 0;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad()] });
});
afterEach(() => {
  vi.useRealTimers();
  setPadOverrides({});
  document.body.replaceChildren();
  if (before) Object.defineProperty(navigator, 'getGamepads', before);
  else delete (navigator as { getGamepads?: unknown }).getGamepads;
});

const frames = (): void => { vi.advanceTimersByTime(100); };

function shown(): { left: () => boolean; card: HTMLElement } {
  const store = memory();
  const card = firstRunHint(store, 1_000_000) as HTMLElement;
  document.body.append(card);
  frames();
  return { card, left: () => card.classList.contains('firstRunFade') && firstRunSeen(store) };
}

describe('the first-fight card and a gamepad', () => {
  it.each([['A', 0], ['RB, dash', 5], ['D-pad right', 15]])('leaves at %s', (_name, button) => {
    const c = shown();
    down = [button];
    frames();
    expect(c.left()).toBe(true);
  });

  it('leaves when the stick is pushed', () => {
    const c = shown();
    stick = 1;
    frames();
    expect(c.left()).toBe(true);
  });

  it('stays for a button already held when it appeared, and for a resting stick', () => {
    down = [0];
    stick = 0.3;
    const c = shown();
    frames();
    expect(c.left()).toBe(false);
  });

  it('stays at the pause button, as bound', () => {
    const c = shown();
    down = [9];
    frames();
    expect(c.left()).toBe(false);
    down = [];
    frames();
    setPadOverrides({ pause: 3, capture: 9 });
    down = [3];
    frames();
    expect(c.left()).toBe(false);
  });

  it('stays through the pause screen, the press that closes it included', () => {
    const c = shown();
    const overlay = document.createElement('div');
    overlay.id = PAUSE_OVERLAY_ID;
    document.body.append(overlay);
    down = [13];
    frames();
    down = [];
    frames();
    // B closes the screen before the card reads the pad in that same frame.
    down = [1];
    overlay.remove();
    frames();
    expect(c.left()).toBe(false);
  });

  it('stops reading the pad once the card is off the page', () => {
    const c = shown();
    c.card.remove();
    frames();
    down = [0];
    frames();
    expect(c.left()).toBe(false);
  });
});
