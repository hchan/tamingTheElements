// @vitest-environment happy-dom
/**
 * Two players at one screen share one pause menu, and either of them can reach Give up (Player 2's pad Start pauses too).
 * The fight cannot tell who is pressing and the loss is always Player 1's, so the button must say so: otherwise Player 2
 * "gives up" and the result reads "Player 2 wins!". The fight's input and the pause dialog are the real ones.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type RenderView, type SimWorld } from '@core/index';
import { mountArenaInput } from '../scenes/arena-input';
import { cleanups, setUpRig, tearDownRig } from './solo-second-pad-testkit';

vi.mock('../hud/action-bar-view', () => ({ ActionBarView: function () { /* none */ } }));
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

function pauseMenu(local2: boolean, onConcede: () => void): { button: () => HTMLElement; status: () => string; open: () => void; close: () => void } {
  const offs: (() => void)[] = [];
  const input = mountArenaInput({
    scene: {} as never,
    launch: { ...(local2 ? { local2: true } : {}), onConcede } as never,
    world: { state: { arcade: new Int32Array(1), world: [0] } } as unknown as SimWorld,
    view: { actionBar: () => ({ tick: 0 }) } as unknown as RenderView,
    arcade: true, online: false,
    swapNotice: () => undefined, audio: () => undefined, togglePause: () => undefined, cheat: () => undefined,
    clicks: [], cleanups: offs,
  });
  cleanups.push(() => { for (const off of offs.splice(0)) off(); });
  return {
    button: () => document.getElementById('pauseGiveUp') as HTMLElement,
    status: () => document.getElementById('pauseStatus')?.textContent ?? '',
    open: () => { input.pauseDialog.open(); },
    close: () => { input.pauseDialog.close(); },
  };
}

describe('Give up in the pause menu', () => {
  it('names Player 1 as the one giving up when two players share the screen, through the confirm step and back', () => {
    const onConcede = vi.fn();
    const menu = pauseMenu(true, onConcede);
    menu.open();
    expect(menu.button().textContent).toBe('Player 1 gives up');
    menu.button().click();
    expect(menu.button().textContent).toBe('Really? Player 1 loses');
    expect(menu.status()).toBe('Press again to confirm. Player 1 loses.');
    menu.close();
    menu.open();
    expect(menu.button().textContent).toBe('Player 1 gives up');
    menu.button().click();
    menu.button().click();
    expect(onConcede).toHaveBeenCalledTimes(1);
  });

  it('stays "Give up" for one player', () => {
    const menu = pauseMenu(false, vi.fn());
    menu.open();
    expect(menu.button().textContent).toBe('Give up');
    menu.button().click();
    expect(menu.button().textContent).toBe('Really give up?');
    expect(menu.status()).toBe('Press Give up again to confirm.');
  });
});
