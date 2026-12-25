import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARCADE_RANDOM_ID, ARCADE_START_ID, arcadePickView } from '@ui/screens/arcade-versus';
import { RACES, LEVELS } from '@ui/screens/arcade-versus-kit';
import { startRouter } from '@ui/router';
import { createPauseDialog } from '../a11y/pause-dialog';
import { padClaimed } from '../platform/input/pad-owner';
import { holdEscape } from './board-keys';
import { boardMenuOption } from './board-menu-option';
import { createTrainingPage } from './training';
import { createQuickView } from './online-quick-view';

/** A player with only a gamepad, on the real screens: `startRouter` installs the menu keys. */
const A = 0;
const B = 1;
const RB = 5;
const DOWN = 13;
const RIGHT = 15;

let down: number[] = [];
let stop: (() => void) | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  down = [];
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  window.location.hash = '';
});
afterEach(() => {
  stop?.();
  stop = undefined;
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
/** The app's router on a fresh container, with the pad already seen. */
function boot(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  stop = startRouter(container);
  frames();
  return container;
}
const active = (): HTMLElement => document.activeElement as HTMLElement;
const pressUntil = (button: number, wanted: (e: HTMLElement) => boolean): HTMLElement => {
  for (let i = 0; i < 60; i++) {
    press(button);
    if (wanted(active())) return active();
  }
  throw new Error(`never reached; focus is on ${active().outerHTML.slice(0, 80)}`);
};

describe('pad only: main menu', () => {
  it('moves to Versus and opens it with A', () => {
    boot();
    pressUntil(DOWN, (e) => e.getAttribute('aria-label') === 'Versus');
    press(A);
    expect(window.location.hash).toMatch(/#(versus|arcade)/);
  });
});

describe('pad only: Versus picker', () => {
  function picker(): { onStart: ReturnType<typeof vi.fn> } {
    const container = boot();
    const onStart = vi.fn();
    container.replaceChildren(arcadePickView({
      races: RACES,
      levels: LEVELS,
      current: { player: 'sindarosa', enemy: 'rokcore', level: '2', size: '1', mode: 'ai', partner: 'rokcore', partner2: 'lavax', enemyPartner: 'rokcore', enemyPartner2: 'lavax' },
      onStart,
      boardOption: boardMenuOption(undefined),
    }));
    (document.activeElement as HTMLElement).blur();
    return { onStart };
  }
  const cursor = (): string => document.querySelector('.heroTile.vsCursor1')?.textContent ?? '';

  it('reaches Random, a choice group and the Board box past the hero grid', () => {
    picker();
    const random = pressUntil(RB, (e) => e.id === ARCADE_RANDOM_ID);
    const clicked = vi.fn();
    random.addEventListener('click', clicked);
    press(A);
    expect(clicked).toHaveBeenCalledTimes(1);
    const size = document.querySelector<HTMLSelectElement>('select[name="size"]');
    pressUntil(RB, (e) => e.getAttribute('role') === 'radio' && e.closest('.settingsOption')?.querySelector('select[name="size"]') !== null);
    press(RIGHT);
    expect(size?.value).not.toBe('1');
    const box = pressUntil(RB, (e) => e instanceof HTMLInputElement && e.type === 'checkbox') as HTMLInputElement;
    press(A);
    expect(box.checked).toBe(true);
  });

  it('on Fight!, the d-pad and A act on the button, not on the hero cursor', () => {
    const { onStart } = picker();
    press(RIGHT); // the grid: Player 1's cursor moves
    const before = cursor();
    pressUntil(RB, (e) => e.id === ARCADE_START_ID);
    press(RIGHT);
    expect(cursor()).toBe(before);
    pressUntil(RB, (e) => e.id === ARCADE_START_ID);
    press(A);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(cursor()).toBe(before);
  });
});

describe('pad only: pause dialog', () => {
  it('reaches Give up, concedes on the second A, and B resumes; nothing moves while the fight runs', () => {
    boot();
    const onResume = vi.fn();
    const onConcede = vi.fn();
    const dialog = createPauseDialog({ onResume, onConcede, onRestart: vi.fn() });
    const before = active();
    press(DOWN);
    expect(active()).toBe(before);
    dialog.open();
    expect(active().id).toBe('pauseResume');
    pressUntil(DOWN, (e) => e.id === 'pauseGiveUp');
    press(A);
    press(A);
    expect(onConcede).toHaveBeenCalledTimes(1);
    press(B);
    expect(onResume).toHaveBeenCalledTimes(1);
    dialog.destroy();
  });
});

describe('pad only: online end panel', () => {
  it('reaches Play again once the match is over, with the finished arena still mounted', () => {
    const container = boot();
    const again = vi.fn();
    const none = vi.fn();
    const view = createQuickView({ find: none, cancel: none, ready: none, retry: none, reload: none, again, leave: none, report: none });
    container.replaceChildren(view.root);
    const dialog = createPauseDialog({ onResume: none });
    view.show('playing');
    (document.activeElement as HTMLElement).blur();
    press(DOWN);
    expect(active()).toBe(document.body);
    view.show('ended');
    frames(600);
    if (active().id !== 'quickAgain') pressUntil(DOWN, (e) => e.id === 'quickAgain');
    press(A);
    expect(again).toHaveBeenCalledTimes(1);
    dialog.destroy();
  });
});

describe('pad only: Training while its fight loads', () => {
  it('B does not leave the page', () => {
    const container = boot();
    const page = createTrainingPage(document, () => ({ run: vi.fn(), stop: vi.fn() }), { list: () => Promise.resolve([]) });
    container.replaceChildren(page.root);
    frames();
    const escape = vi.fn();
    document.addEventListener('keydown', escape);
    press(B);
    expect(escape).not.toHaveBeenCalled();
    document.removeEventListener('keydown', escape);
    page.dispose();
  });
});

describe('leaving the app', () => {
  it('stops polling the pad when the router stops', () => {
    boot();
    const read = vi.spyOn(navigator, 'getGamepads');
    frames();
    expect(read).toHaveBeenCalled();
    stop?.();
    stop = undefined;
    read.mockClear();
    frames(500);
    expect(read).not.toHaveBeenCalled();
  });
});

describe('the Board reads the pad itself', () => {
  it('claims it while it runs', () => {
    const release = holdEscape(() => false);
    expect(padClaimed()).toBe(true);
    release();
    expect(padClaimed()).toBe(false);
  });
});
