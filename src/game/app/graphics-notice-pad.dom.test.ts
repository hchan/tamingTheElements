// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPadNav, SETTLE_MS } from '@ui/pad-nav';
import { createPauseDialog, type PauseDialog } from '../a11y/pause-dialog';
import { resetPadUsed } from '../platform/input/pad-used';
import { guardGame, type GuardedGame } from '../boot/game-guard';

/** The graphics notice covers a fight: a key or a click reaches "Reload page" and "Back to menu", and so must a gamepad. */
const A = 0;
const DOWN = 13;
const before = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
let down: number[] = [];
let now = 0;
let poll: (nowMs: number) => boolean;
let dialog: PauseDialog | undefined;
let canvas: HTMLCanvasElement;
let reloads = 0;
const onReload = (e: Event): void => {
  reloads += 1;
  e.stopImmediatePropagation();
};

beforeEach(() => {
  down = [];
  now = 0;
  reloads = 0;
  resetPadUsed();
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  vi.spyOn(window.location, 'reload').mockImplementation(() => undefined);
  window.addEventListener('tte:before-reload', onReload);
  // A local fight as the app mounts it, with its (closed) pause overlay on the body.
  const battle = document.createElement('div');
  battle.id = 'battle';
  const host = document.createElement('div');
  host.id = 'game';
  battle.append(host);
  document.body.append(battle);
  canvas = document.createElement('canvas');
  const ready: (() => void)[] = [];
  const game: GuardedGame = {
    step: () => undefined,
    canvas,
    events: { once: (event, fn) => { if (event === 'ready') ready.push(fn); }, emit: () => undefined },
    loop: { stop: () => undefined },
    destroy: () => undefined,
  };
  guardGame(game, host, { online: false, loading: false });
  for (const fn of ready) fn();
  dialog = createPauseDialog({ onResume: vi.fn(), onPause: vi.fn() });
  poll = createPadNav(document);
  frames();
});
afterEach(() => {
  vi.restoreAllMocks();
  window.removeEventListener('tte:before-reload', onReload);
  dialog?.destroy();
  document.body.replaceChildren();
  if (before) Object.defineProperty(navigator, 'getGamepads', before);
  else delete (navigator as { getGamepads?: unknown }).getGamepads;
});

function frames(ms = 48): void {
  for (let t = 0; t < ms; t += 16) poll((now += 16));
}
const press = (button: number): void => {
  down = [button];
  frames();
  down = [];
  frames();
};
const lose = (): void => {
  canvas.dispatchEvent(new Event('webglcontextlost'));
  frames();
};
const settle = (): void => { frames(SETTLE_MS); };
const focused = (): string | null | undefined => document.activeElement?.textContent;

describe('the graphics notice and a gamepad', () => {
  it('walks to Reload page and Back to menu, and A presses Reload', () => {
    lose();
    settle();
    press(DOWN);
    expect(focused()).toBe('Reload page');
    press(DOWN);
    expect(focused()).toBe('Back to menu');
    press(DOWN);
    press(A);
    expect(reloads).toBe(1);
  });

  it('ignores the attack buttons still being mashed as it appears', () => {
    lose();
    press(A);
    press(A);
    expect(document.activeElement).toBe(document.body);
    expect(reloads).toBe(0);
    settle();
    press(A);
    expect(focused()).toBe('Reload page');
    expect(reloads).toBe(0);
  });

  it('stays on the notice when a pause menu lies unseen under it', () => {
    dialog?.open();
    frames();
    lose();
    settle();
    press(DOWN);
    expect(focused()).toBe('Reload page');
  });

  it('leaves the pad to the fight again once the picture is back', () => {
    lose();
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    settle();
    press(DOWN);
    expect(document.activeElement).toBe(document.body);
  });
});
