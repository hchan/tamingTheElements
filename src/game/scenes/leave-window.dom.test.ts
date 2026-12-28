// @vitest-environment happy-dom
/**
 * Leaving a local two-player fight and coming back: a window blur (the page stays visible), a hidden tab, or both in either
 * order. The real driver, keyboards, pause dialog and listeners, wired as Arena wires them.
 */
import type { ObservationView } from '@core/index';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPauseDialog } from '../a11y/pause-dialog';
import { KeyboardAgent } from '../input/keyboard-agent';
import { P2_BINDINGS } from '../input/local-two';
import { FixedStepDriver, pauseOnHidden, STEP_MS } from '../loop/fixed-step-driver';
import { pauseOnBlur, togglePause } from './arena-pause';

const view = {} as ObservationView;
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function fight(start: { readonly hidden?: boolean } = {}) {
  let now = 0;
  let hidden = start.hidden === true;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  const keyboard = new KeyboardAgent({ capturable: () => false });
  const second = new KeyboardAgent({ capturable: () => false, bindings: P2_BINDINGS, cheatsEnabled: false });
  const commands: [number, number][] = [];
  const driver = new FixedStepDriver({ now: () => now, tick: () => { commands.push([keyboard.observe(view), second.observe(view)]); } });
  const toggle = (): void => { togglePause({ driver, ended: false, online: false, keyboard, second, dialog }); };
  const dialog = createPauseDialog({ onResume: toggle });
  cleanups.push(
    keyboard.attach(window),
    second.attach(window),
    pauseOnHidden(document, driver),
    pauseOnBlur(window, driver, dialog, toggle),
    () => { dialog.destroy(); },
  );
  const visibility = (to: boolean): void => {
    hidden = to;
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  };
  /** Lets `ms` of wall time pass and returns the ticks the sim ran for it. */
  const play = (ms: number): number => {
    const before = commands.length;
    now += ms;
    driver.frame();
    return commands.length - before;
  };
  const hold = (code: string): void => { window.dispatchEvent(new KeyboardEvent('keydown', { code })); };
  const last = (): [number, number] | undefined => commands.at(-1);
  return {
    driver, dialog, play, hold, last,
    blur: () => window.dispatchEvent(new Event('blur')),
    focus: () => window.dispatchEvent(new Event('focus')),
    hide: () => { visibility(true); },
    show: () => { visibility(false); },
  };
}

describe('a fight that starts while the window is already unfocused', () => {
  // Survival chains its next fight with no press, so the blur can fall between two fights.
  it('opens the pause menu at once and waits for the player', () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    const f = fight();
    expect(overlays()).toBe(1);
    expect(f.play(60_000)).toBe(0);
    resume();
    expect(f.play(STEP_MS)).toBe(1);
  });

  it('a tab hidden while it loaded: the menu is up when the player comes back', () => {
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    const f = fight({ hidden: true });
    focus.mockReturnValue(true);
    f.show();
    f.focus();
    expect(overlays()).toBe(1);
    expect(f.play(60_000)).toBe(0);
    resume();
    expect(f.play(STEP_MS)).toBe(1);
  });
});

const overlays = (): number => document.querySelectorAll('#pauseOverlay:not([hidden])').length;
const resume = (): void => { document.getElementById('pauseResume')?.click(); };
const holdBoth = (f: ReturnType<typeof fight>): void => {
  f.hold('ArrowRight');
  f.hold(P2_BINDINGS.left[0] ?? '');
  f.play(STEP_MS);
  expect(f.last()?.every((c) => c !== 0)).toBe(true);
};

describe('leaving the window mid-fight', () => {
  for (const [name, leave, back] of [
    ['blur only', ['blur'], ['focus']],
    ['blur then hidden', ['blur', 'hide'], ['show', 'focus']],
    ['hidden then blur', ['hide', 'blur'], ['focus', 'show']],
  ] as const) {
    it(`${name}: one pause, one menu, one resume; both players let go; no burst`, () => {
      const f = fight();
      holdBoth(f);
      for (const event of leave) f[event]();
      expect(f.play(60_000)).toBe(0);
      for (const event of back) f[event]();
      expect(f.play(1000)).toBe(0);
      expect(overlays()).toBe(1);
      expect(document.activeElement?.id).toBe('pauseResume');
      // Leaving again with the menu up neither resumes nor stacks a second one.
      f.blur();
      expect(overlays()).toBe(1);
      expect(f.driver.isPausedFor('user')).toBe(true);
      resume();
      expect(overlays()).toBe(0);
      expect(f.driver.isPaused).toBe(false);
      expect(f.play(0)).toBe(0);
      expect(f.play(STEP_MS)).toBe(1);
      expect(f.last()).toEqual([0, 0]);
    });
  }

  it('hidden with no blur: the sim holds with no menu, runs on when shown, and both players have let go', () => {
    const f = fight();
    holdBoth(f);
    f.hide();
    expect(f.play(60_000)).toBe(0);
    f.show();
    expect(overlays()).toBe(0);
    expect(f.play(0)).toBe(0);
    expect(f.play(STEP_MS)).toBe(1);
    expect(f.last()).toEqual([0, 0]);
  });
});
