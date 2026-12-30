// @vitest-environment happy-dom
/** The pad's way out of a live online match reads one pad at a time, and never takes another's buttons for new presses. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetPadUsed } from '../platform/input/pad-used';
import { createPadLeave, type PadLeave } from './online-pad-leave';

const START = 9;
let frames: FrameRequestCallback[] = [];
/** Start held per pad slot; null is an unplugged one. */
let slots: (boolean | null)[] = [];
let leave: PadLeave | undefined;

const frame = (): void => {
  const due = frames;
  frames = [];
  for (const f of due) f(0);
};

beforeEach(() => {
  resetPadUsed();
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => slots.map((start, index) => (start === null ? null : { index, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === START && start, value: 0 })) })),
  });
});
afterEach(() => {
  leave?.watch(false);
  leave = undefined;
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'getGamepads');
  document.body.replaceChildren();
});

function watching(): PadLeave {
  const screen = document.createElement('div');
  document.body.append(screen);
  leave = createPadLeave(screen, () => undefined);
  leave.watch(true);
  frame();
  return leave;
}

describe('the online Leave prompt and the pad', () => {
  it('opens on a fresh press of the pause button', () => {
    slots = [false];
    const prompt = watching();
    slots = [true];
    frame();
    expect(prompt.isOpen).toBe(true);
  });

  it('stays shut when the pad is pulled out and a second one has its pause button stuck down', () => {
    slots = [false, true];
    const prompt = watching();
    slots = [null, true];
    frame();
    frame();
    expect(prompt.isOpen).toBe(false);
  });
});

describe('the online Leave prompt and the keyboard', () => {
  const tab = (shiftKey = false): boolean => {
    const e = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
    (document.activeElement ?? document.body).dispatchEvent(e);
    return e.defaultPrevented;
  };
  const at = (): string => document.activeElement?.id ?? '';

  it('keeps Tab and Shift+Tab between Stay and Leave', () => {
    slots = [false];
    watching();
    slots = [true];
    frame();
    expect(at()).toBe('onlineStay');
    for (const [shift, to] of [[true, 'onlineLeaveNow'], [true, 'onlineStay'], [false, 'onlineLeaveNow'], [false, 'onlineStay']] as const) {
      expect(tab(shift)).toBe(true);
      expect(at()).toBe(to);
    }
    // Focus lost to the page comes back into the prompt.
    (document.activeElement as HTMLElement).blur();
    tab();
    expect(at()).toBe('onlineStay');
  });
});
