// @vitest-environment happy-dom
/**
 * A gamepad button first pressed in the pause menu and still down as the fight resumes belongs to the menu. The real
 * keyboard agent, pause toggle, dialog and pad menu nav (whose A and B act on release).
 */
import { Cmd, type ObservationView } from '@core/index';
import { createPadNav } from '@ui/pad-nav';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog } from '../a11y/pause-dialog';
import { KeyboardAgent } from '../input/keyboard-agent';
import { togglePause } from '../scenes/arena-pause';

const A = 0;
const B = 1;
const X = 2;
const START = 9;
const RIGHT = 15;

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

function fight() {
  const down = new Set<number>();
  const axes = [0, 0, 0, 0];
  const pad = () => ({ index: 0, connected: true, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.has(i) })) });
  vi.stubGlobal('navigator', { getGamepads: () => [pad()] });
  let paused = false;
  const driver = { isPausedFor: () => paused, pause: () => { paused = true; }, resume: () => { paused = false; } };
  const toggle = (): void => { togglePause({ driver, ended: false, online: false, keyboard, second: undefined, dialog }); };
  const keyboard: KeyboardAgent = new KeyboardAgent({
    capturable: () => false,
    arcade: true,
    gamepad: pad,
    dialogOpen: () => dialog.isOpen,
    onEffect: (e) => { if (e === 'pause') toggle(); },
  });
  const dialog = createPauseDialog({ onResume: toggle });
  const nav = createPadNav(document);
  cleanups.push(() => { dialog.destroy(); });
  let now = 0;
  /** One rendered frame, as the app runs it; returns the command of its tick, or undefined while paused. */
  const frame = (): number | undefined => {
    now += 1000;
    keyboard.pollPad();
    nav(now);
    return paused ? undefined : keyboard.observe({} as ObservationView);
  };
  const press = (b: number): number | undefined => { down.add(b); return frame(); };
  const release = (b: number): number | undefined => { down.delete(b); return frame(); };
  const pause = (): void => {
    press(START);
    release(START);
    expect(dialog.isOpen).toBe(true);
    frame();
  };
  frame();
  frame();
  return { dialog, frame, press, release, pause, axes };
}

describe('a pad button pressed in the pause menu', () => {
  for (const [name, button] of [['A on Resume', A], ['B to go back', B]] as const) {
    it(`${name} resumes on release, so it does not attack`, () => {
      const f = fight();
      f.pause();
      f.press(button);
      expect(f.dialog.isOpen).toBe(true);
      expect(f.release(button)).toBe(0);
      expect(f.dialog.isOpen).toBe(false);
      expect(f.frame()).toBe(0);
    });
  }

  it('X or the d-pad held through a Start resume does nothing until pressed again', () => {
    const f = fight();
    f.pause();
    f.press(X);
    f.press(RIGHT);
    f.press(START);
    expect(f.dialog.isOpen).toBe(false);
    expect(f.frame()).toBe(0);
    f.release(START);
    f.release(RIGHT);
    f.release(X);
    expect(f.press(X)).toBe(Cmd.weather);
  });

  it('a button held since before the pause is still held after it, and the stick still moves', () => {
    const f = fight();
    expect(f.press(X)).toBe(Cmd.weather);
    f.pause();
    f.axes[0] = 1;
    f.press(START);
    expect(f.dialog.isOpen).toBe(false);
    expect(f.frame()).toBe(Cmd.weather | Cmd.right);
  });
});
