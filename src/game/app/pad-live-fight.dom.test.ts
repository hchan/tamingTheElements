import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRouter } from '@ui/router';
import { createPauseDialog, isPauseDialogOpen, pauseHint, type PauseDialog } from '../a11y/pause-dialog';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { padClaimed } from '../platform/input/pad-owner';
import { resetPadUsed } from '../platform/input/pad-used';
import { createQuickView, type QuickView } from './online-quick-view';
import { createTrainingPage } from './training';

/** A player with only a gamepad, over a live fight: the pause dialog, the Training panel and an online match. */
const A = 0;
const B = 1;
const START = 9;
const UP = 12;
const DOWN = 13;
const KEYS = 'Press Escape or Shift P to resume.';

let down: number[] = [];
let stop: (() => void) | undefined;
let dialog: PauseDialog | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetPadUsed();
  down = [];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  window.location.hash = '';
});
afterEach(() => {
  dialog?.destroy();
  dialog = undefined;
  stop?.();
  stop = undefined;
  setPadOverrides({});
  vi.useRealTimers();
  document.body.replaceChildren();
});

const frames = (ms = 50): void => { vi.advanceTimersByTime(ms); };
const press = (button: number): void => {
  down = [button];
  frames();
  down = [];
  frames();
};
const active = (): HTMLElement => document.activeElement as HTMLElement;
const pressUntil = (button: number, wanted: (e: HTMLElement) => boolean): HTMLElement => {
  for (let i = 0; i < 40; i++) {
    if (wanted(active())) return active();
    press(button);
  }
  throw new Error(`never reached; focus is on ${active().outerHTML.slice(0, 80)}`);
};
/** The app's router on a fresh container, with the pad already seen. */
function boot(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  stop = startRouter(container);
  frames();
  return container;
}

describe('the pause hint', () => {
  const hintText = (): string => document.querySelector('#pauseHint')?.textContent ?? '';

  it('names keys only until a pad is pressed, then the pad button too', () => {
    boot();
    dialog = createPauseDialog({ onResume: vi.fn() });
    dialog.open();
    expect(hintText()).toBe(KEYS);
    dialog.close();
    press(DOWN); // while the fight runs
    dialog.open();
    expect(hintText()).toBe(`${KEYS} On a gamepad, press Start or B.`);
    dialog.close();
    setPadOverrides({ pause: 8 });
    expect(pauseHint(), 'follows the bound button').toBe(`${KEYS} On a gamepad, press Back or B.`);
    setPadOverrides({ pause: 0 });
    expect(pauseHint(), 'a menu key never resumes by itself').toBe(`${KEYS} On a gamepad, press B.`);
  });
});

describe('Training, from the pause dialog', () => {
  function training(): { onResume: ReturnType<typeof vi.fn>; page: ReturnType<typeof createTrainingPage> } {
    const container = boot();
    const page = createTrainingPage(document, () => ({ run: vi.fn(), stop: vi.fn() }), { list: () => Promise.resolve([]) });
    container.replaceChildren(page.root);
    const onResume = vi.fn();
    dialog = createPauseDialog({ onResume });
    dialog.open();
    frames();
    return { onResume, page };
  }
  const panel = (): HTMLElement => document.querySelector<HTMLElement>('#trainingPanel') as HTMLElement;
  const inPanel = (e: HTMLElement): boolean => panel().contains(e);

  it('changes an option with the fight still paused, and B goes back to the dialog, then resumes', () => {
    const { onResume, page } = training();
    pressUntil(DOWN, (e) => e.id === 'pauseTraining');
    press(A);
    expect(isPauseDialogOpen()).toBe(true);
    expect(inPanel(active())).toBe(true);
    const toggle = pressUntil(DOWN, (e) => inPanel(e) && e.getAttribute('aria-pressed') !== null);
    const was = toggle.getAttribute('aria-pressed');
    press(A);
    expect(toggle.getAttribute('aria-pressed')).not.toBe(was);
    // The rows were drawn again; the way back is still there.
    expect(panel().querySelector('#pauseBack')).not.toBeNull();
    press(B);
    expect(onResume).not.toHaveBeenCalled();
    expect(active().id).toBe('pauseTraining');
    expect(panel().querySelector('#pauseBack')).toBeNull();
    expect(panel().getAttribute('aria-modal')).toBeNull();
    expect(panel().getAttribute('role')).toBe('group');
    press(B);
    expect(onResume).toHaveBeenCalledTimes(1);
    page.dispose();
  });

  it('Back to pause menu returns, resuming puts the panel back, and a left page offers nothing', () => {
    const { page } = training();
    pressUntil(DOWN, (e) => e.id === 'pauseTraining');
    press(A);
    pressUntil(UP, (e) => e.id === 'pauseBack');
    press(A);
    expect(active().id).toBe('pauseTraining');
    press(A);
    dialog?.close(); // the pause button: the keyboard agent's toggle
    expect(panel().getAttribute('aria-modal')).toBeNull();
    expect(document.querySelector('#pauseBack')).toBeNull();
    dialog?.open();
    expect(active().id).toBe('pauseResume');
    dialog?.close();
    page.dispose();
    dialog?.open();
    expect(document.querySelector('#pauseTraining')).toBeNull();
  });
});

describe('a live online match', () => {
  function match(): { view: QuickView; leave: ReturnType<typeof vi.fn> } {
    const container = boot();
    const leave = vi.fn();
    const none = vi.fn();
    const view = createQuickView({ find: none, cancel: none, ready: none, retry: none, reload: none, again: none, leave, report: none });
    container.replaceChildren(view.root);
    view.show('playing');
    (document.activeElement as HTMLElement).blur();
    frames();
    return { view, leave };
  }
  const prompt = (): Element | null => document.querySelector('#onlineLeavePrompt');

  it('Start opens a prompt on Stay; leaving takes two presses of Leave', () => {
    const { leave } = match();
    press(START);
    expect(prompt()).not.toBeNull();
    expect(active().id).toBe('onlineStay');
    expect(padClaimed(), 'the fight still reads the pad').toBe(false);
    press(A);
    expect(prompt()).toBeNull();
    press(START);
    pressUntil(DOWN, (e) => e.id === 'onlineLeaveNow');
    press(A);
    expect(leave).not.toHaveBeenCalled();
    expect(active().textContent).toBe('Really leave?');
    press(A);
    expect(leave).toHaveBeenCalledTimes(1);
    expect(prompt()).toBeNull();
  });

  it('a double-click on Leave only asks; the next click leaves', () => {
    const { leave } = match();
    press(START);
    const button = document.querySelector('#onlineLeaveNow');
    const click = (detail: number): void => { button?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail })); };
    click(1);
    click(2);
    expect(leave).not.toHaveBeenCalled();
    click(1);
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it('B and Start close it without leaving, and the Escape goes no further', () => {
    const { leave } = match();
    const beyond = vi.fn();
    document.addEventListener('keydown', beyond);
    press(START);
    expect(prompt()).not.toBeNull();
    press(B);
    expect(prompt()).toBeNull();
    expect(beyond).not.toHaveBeenCalled();
    press(START);
    expect(prompt()).not.toBeNull();
    press(START);
    expect(prompt()).toBeNull();
    expect(leave).not.toHaveBeenCalled();
    document.removeEventListener('keydown', beyond);
  });

  it('goes with the match: at its end, and when the screen is left', () => {
    const { view } = match();
    press(START);
    view.show('ended');
    expect(prompt()).toBeNull();
    press(START);
    expect(prompt()).toBeNull();
    view.show('playing');
    frames();
    press(START);
    expect(prompt()).not.toBeNull();
    view.root.remove();
    frames();
    expect(prompt()).toBeNull();
    press(START);
    expect(prompt()).toBeNull();
  });
});
