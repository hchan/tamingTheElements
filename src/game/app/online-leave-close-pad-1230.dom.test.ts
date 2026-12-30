// @vitest-environment happy-dom
/**
 * The B press that closes the online Leave prompt is the prompt's: the fight does not use it until it is let go. The match
 * keeps running, and every other button acts as ever. Also: a button held as a fight starts (the confirm press that began a
 * Board contest) is no press. The real prompt, menu keys and fight input; only the views are faked.
 */
import { Cmd } from '@core/index';
import { createPadNav } from '@ui/pad-nav';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPadLeave } from './online-pad-leave';
import { A, START, cleanups, fight, hold, sees, setUpRig, tearDownRig } from './solo-second-pad-testkit';

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: function () { /* none */ } }));
vi.mock('../a11y/pause-dialog', () => ({ createPauseDialog: () => ({ destroy: () => undefined, isOpen: false }), isPauseDialogOpen: () => false }));
vi.mock('../a11y/announcer', () => ({
  MATCH_START: 'start',
  MATCH_START_ONLINE: 'start-online',
  withHistory: <T>(fn: T): T => fn,
  createLiveRegion: () => ({ speak: () => undefined, destroy: () => undefined }),
  Announcer: class { say(): void { /* none */ } },
  announcerOptionsFor: () => ({}),
}));
vi.mock('../hud/screen-box', () => ({ screenBox: () => ({}) }));
vi.mock('../platform/test-hook', () => ({ counted: (w: unknown) => w }));

const B = 1;

beforeEach(() => { setUpRig(1); });
afterEach(() => { tearDownRig(); vi.unstubAllGlobals(); });

/** A live online match with its Leave prompt watching; `tick` is one rendered frame and returns the fight's command. */
function online() {
  let frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  document.body.innerHTML = '<div class="onlineQuick"><div class="onlineLive"></div></div>';
  const screen = document.querySelector<HTMLElement>('.onlineQuick');
  if (!screen) throw new Error('no screen');
  const leave = createPadLeave(screen, () => undefined);
  leave.watch(true);
  cleanups.push(() => { leave.watch(false); });
  const f = fight('online');
  const nav = createPadNav(document);
  let now = 0;
  const tick = (): number => {
    const due = frames;
    frames = [];
    for (const run of due) run(now);
    f.keyboard.pollPad();
    nav((now += 1000));
    return sees(f.keyboard);
  };
  const press = (b: number): number => { hold(0, b, true); return tick(); };
  const release = (b: number): number => { hold(0, b, false); return tick(); };
  tick();
  tick();
  const open = (): void => {
    press(START);
    release(START);
    tick();
    expect(leave.isOpen).toBe(true);
  };
  return { leave, tick, press, release, open };
}

describe('B on the online Leave prompt', () => {
  it('closes it without using the second ability, and works again once let go', () => {
    const m = online();
    m.open();
    expect(m.press(B)).toBe(0);
    expect(m.tick()).toBe(0);
    expect(m.release(B)).toBe(0);
    expect(m.leave.isOpen).toBe(false);
    expect(m.tick()).toBe(0);
    expect(m.press(B)).toBe(Cmd.secondary);
  });

  it('held from before the prompt opened, it stays with the fight', () => {
    const m = online();
    expect(m.press(B)).toBe(Cmd.secondary);
    m.press(START);
    expect(m.release(START)).toBe(Cmd.secondary);
    expect(m.leave.isOpen).toBe(true);
  });

  it('A still attacks while the prompt is up', () => {
    const m = online();
    m.open();
    expect(m.press(A)).toBe(Cmd.primary);
  });
});

describe('a button held as a fight starts', () => {
  it('A does not attack until pressed again', () => {
    hold(0, A, true);
    const f = fight();
    const tick = (): number => { f.keyboard.pollPad(); return sees(f.keyboard); };
    expect(tick()).toBe(0);
    expect(tick()).toBe(0);
    hold(0, A, false);
    expect(tick()).toBe(0);
    hold(0, A, true);
    expect(tick()).toBe(Cmd.primary);
  });
});
