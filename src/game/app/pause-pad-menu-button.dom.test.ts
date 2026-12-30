// @vitest-environment happy-dom
/**
 * Pause rebound to a button the menus use (d-pad, LB, RB, as well as A and B): in a pause menu that press is the menu's,
 * so moving through the menu must not resume the fight or close the online Leave prompt.
 */
import { createPadNav } from '@ui/pad-nav';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog, pauseHint } from '../a11y/pause-dialog';
import { KeyboardAgent } from '../input/keyboard-agent';
import { padBind, setPadOverrides } from '../platform/input/pad-bindings';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { bonusStagePause } from './bonus-stage-pause';
import { createPadLeave } from './online-pad-leave';

const down = new Set<number>();
const pad = () => ({ index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.has(i), value: 0 })) });
let frames: FrameRequestCallback[] = [];
const cleanups: (() => void)[] = [];

function rebindPause(button: number): void {
  setPadOverrides(padBind({}, 'pause', button).overrides);
  vi.stubGlobal('navigator', { getGamepads: () => [pad()] });
}

afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  down.clear();
  frames = [];
  setPadOverrides({});
  resetPadUsed();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe.each([
  ['LB', 4],
  ['RB', 5],
  ['D-pad Up', 12],
  ['D-pad Down', 13],
  ['D-pad Left', 14],
  ['D-pad Right', 15],
])('Pause rebound to %s', (name, button) => {
  it('moves through a fight\'s pause menu without resuming', () => {
    rebindPause(button);
    let toggles = 0;
    const dialog = createPauseDialog({ onResume: () => undefined, onRestart: () => undefined });
    cleanups.push(() => { dialog.destroy(); });
    const agent = new KeyboardAgent({ capturable: () => false, gamepad: pad, dialogOpen: () => dialog.isOpen, onEffect: (e) => { if (e === 'pause') toggles++; } });
    const nav = createPadNav(document);
    agent.pollPad();
    nav(0);
    dialog.open();
    down.add(button);
    agent.pollPad();
    nav(1000);
    nav(1016);
    expect(document.activeElement?.id).not.toBe('pauseResume');
    expect(toggles).toBe(0);
  });

  it('moves through the Bonus Stage pause menu without resuming', () => {
    rebindPause(button);
    const bonus = bonusStagePause(() => undefined);
    cleanups.push(() => { bonus.destroy(); });
    bonus.pollPad();
    bonus.pause();
    down.add(button);
    bonus.pollPad();
    expect(bonus.paused).toBe(true);
  });

  it('moves through the online Leave prompt without closing it', () => {
    rebindPause(button);
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const frame = (): void => { for (const f of frames.splice(0)) f(0); };
    const screen = document.createElement('div');
    document.body.append(screen);
    const leave = createPadLeave(screen, () => undefined);
    cleanups.push(() => { leave.watch(false); });
    leave.watch(true);
    frame();
    for (let press = 0; press < 2; press++) {
      down.add(button);
      frame();
      down.clear();
      frame();
    }
    expect(leave.isOpen).toBe(true);
    expect(document.getElementById('onlineLeaveHint')?.textContent).not.toContain(name);
  });

  it('is not named as the way to resume', () => {
    rebindPause(button);
    notePadUsed();
    expect(pauseHint()).toContain('On a gamepad, press B.');
  });
});
