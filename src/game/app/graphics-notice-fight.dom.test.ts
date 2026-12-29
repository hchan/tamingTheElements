// @vitest-environment happy-dom
/**
 * "The graphics stopped." covers the screen: an online fight goes on stepping under it, so neither the gamepad nor the
 * keyboard may act there. The notice, the fight's input, the Leave prompt and the join offer are the real ones.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd } from '@core/index';
import { guardGame, type GuardedGame } from '../boot/game-guard';
import { createPadLeave } from './online-pad-leave';
import { DOWN, RIGHT, START, cleanups, fight, frame, hold, join, picking, sees, setUpRig, tearDownRig } from './solo-second-pad-testkit';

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

beforeEach(() => { setUpRig(); });
afterEach(tearDownRig);

/** The real guard over a game whose frames are counted; returns what loses and restores the picture. */
function guarded(online: boolean): { lose: () => void; restore: () => void; frames: () => number; step: () => void } {
  const host = document.createElement('div');
  const canvas = document.createElement('canvas');
  host.append(canvas);
  document.body.append(host);
  let ran = 0;
  const ready: (() => void)[] = [];
  const destroyed: (() => void)[] = [];
  const game: GuardedGame = {
    step: () => { ran++; },
    canvas,
    events: { once: (event, fn) => { (event === 'ready' ? ready : destroyed).push(fn); }, emit: () => undefined },
    loop: { stop: () => undefined },
    destroy: () => undefined,
  };
  guardGame(game, host, { online, loading: false });
  for (const fn of ready) fn();
  cleanups.push(() => { for (const fn of destroyed) fn(); });
  return {
    lose: () => { canvas.dispatchEvent(new Event('webglcontextlost')); },
    restore: () => { canvas.dispatchEvent(new Event('webglcontextrestored')); },
    frames: () => ran,
    step: () => { game.step(0, 16); },
  };
}
const key = (type: 'keydown' | 'keyup', code: string): void => {
  document.body.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
};
type Fight = ReturnType<typeof fight>;
/** One fight frame as the arena runs it: the pad poll, then the tick's command. */
const tick = (f: Fight): number => {
  f.keyboard.pollPad();
  return sees(f.keyboard);
};

describe('a fight under the graphics notice', () => {
  it('does not read the pad in an online match, which keeps stepping', () => {
    const g = guarded(true);
    const f = fight('online');
    hold(0, RIGHT, true);
    expect(tick(f) & Cmd.right).toBe(Cmd.right);
    g.lose();
    g.step();
    expect(g.frames()).toBe(1);
    expect(tick(f)).toBe(0);
    hold(0, DOWN, true);
    expect(tick(f)).toBe(0);
  });

  it('sends nothing for a key held as the picture went', () => {
    const g = guarded(true);
    const f = fight('online');
    key('keydown', 'KeyD');
    expect(tick(f) & Cmd.right).toBe(Cmd.right);
    g.lose();
    expect(tick(f)).toBe(0);
  });

  it('sends nothing for a key pressed under the notice', () => {
    const g = guarded(true);
    const f = fight('online');
    g.lose();
    key('keydown', 'KeyD');
    expect(tick(f)).toBe(0);
  });

  it('takes a button still held when the picture returns as no new press, then plays on', () => {
    const g = guarded(true);
    const f = fight('online');
    tick(f);
    g.lose();
    hold(0, START, true);
    expect(tick(f)).toBe(0);
    g.restore();
    tick(f);
    expect(f.toggles()).toBe(0);
    hold(0, START, false);
    hold(0, RIGHT, true);
    expect(tick(f) & Cmd.right).toBe(Cmd.right);
  });

  it('opens no Leave prompt under the notice', () => {
    const due: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => due.push(fn));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    const poll = (): void => { for (const fn of due.splice(0)) fn(0); };
    const g = guarded(true);
    const screen = document.createElement('div');
    document.body.append(screen);
    const leave = createPadLeave(screen, () => undefined);
    cleanups.push(() => { leave.watch(false); vi.unstubAllGlobals(); });
    leave.watch(true);
    poll();
    g.lose();
    hold(0, START, true);
    poll();
    expect(leave.isOpen).toBe(false);
    g.restore();
    poll(); // held since the notice: not a press
    expect(leave.isOpen).toBe(false);
    hold(0, START, false);
    poll();
    hold(0, START, true);
    poll();
    expect(leave.isOpen).toBe(true);
  });

  it('opens no second-player hero picker under the notice', () => {
    const g = guarded(false);
    const offer = join();
    frame();
    g.lose();
    hold(1, START, true);
    frame();
    expect(picking(offer())).toBe(false);
  });

  it('holds the World Tour board and local fights still: their frames, which read the pad, do not run', () => {
    const g = guarded(false);
    g.lose();
    g.step();
    expect(g.frames()).toBe(0);
  });
});
