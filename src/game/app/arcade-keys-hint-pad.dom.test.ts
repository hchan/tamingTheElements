// @vitest-environment happy-dom
/** The two-player controls hint names the device each player is using, as the action bar does. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { setPadOverrides } from '../platform/input/pad-bindings';
import { ROUND_OVER_EVENT, SEAT_DEVICE_EVENT } from '../platform/battle-window-events';
import { dropKeysHint, keysHint } from './arcade-keys-hint';
import { arcadeVersusScreen } from './arcade-versus';
import { ctx, deps, installArcadeHooks, setSel, submit } from './arcade-versus-test-helpers';
import { flush } from './flow-kit';

vi.mock('../boot/webgl-check', async () => (await import('./arcade-versus-test-helpers')).webglMock());
vi.mock('../boot/phaser-config', async () => (await import('./arcade-versus-test-helpers')).phaserConfigMock());
vi.mock('./arcade-setup', async () => (await import('./arcade-versus-test-helpers')).arcadeSetupMock());

const pad = (index: number): object => ({ index, connected: true, axes: [0, 0, 0, 0], buttons: [] });
let pads: object[] = [];
const lines = (p: HTMLElement): string[] => [...p.querySelectorAll('span')].map((s) => s.textContent);
const say = (side: number, byPad: boolean): void => { window.dispatchEvent(new CustomEvent(SEAT_DEVICE_EVENT, { detail: { side, pad: byPad } })); };

beforeEach(() => {
  pads = [];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  resetPadUsed();
  setPadOverrides({});
});
afterEach(() => { dropKeysHint(); });

describe('keysHint for gamepad players', () => {
  it('two pad players read pad buttons as bound', () => {
    pads = [pad(0), pad(1)];
    notePadUsed();
    const [one, two] = lines(keysHint(undefined, 3));
    expect(one).toBe('Player 1: left stick move, A attack, B attack 2, RB dash, LT guard, RT super, LB tag, LB + right stick tag 2');
    expect(two).toBe(one?.replace('Player 1', 'Player 2'));
    setPadOverrides({ primary: 1, secondary: 0 });
    expect(lines(keysHint(undefined, 1))[0]).toBe('Player 1: left stick move, B attack, A attack 2, RB dash, LT guard, RT super');
  });

  it('with one pad only its player reads pad buttons', () => {
    pads = [pad(0)];
    notePadUsed();
    const [one, two] = lines(keysHint(undefined, 1));
    expect(one).toMatch(/^Player 1: left stick move, A attack/);
    expect(two).toMatch(/^Player 2: I J K L move, U attack/);
  });

  it('follows the device a player uses next, and stops listening once the round is over', () => {
    const p = keysHint(undefined, 2);
    const keys = lines(p);
    say(1, true);
    expect(lines(p)).toEqual([keys[0], 'Player 2: left stick move, A attack, B attack 2, RB dash, LT guard, RT super, LB tag']);
    say(1, false);
    expect(lines(p)).toEqual(keys);
    const off = vi.spyOn(window, 'removeEventListener');
    window.dispatchEvent(new Event(ROUND_OVER_EVENT));
    expect(off).toHaveBeenCalledWith(SEAT_DEVICE_EVENT, expect.any(Function));
    off.mockRestore();
    say(0, true);
    expect(lines(p)).toEqual(keys);
  });
});

describe('the two-player first-fight card', () => {
  installArcadeHooks();

  async function card(): Promise<string> {
    window.localStorage.clear();
    arcadeVersusScreen(deps()).mount(ctx.host);
    setSel('arcadeMode', 'local');
    submit();
    await flush();
    return ctx.host.querySelector('#firstRunHint')?.textContent ?? '';
  }

  it('names pad buttons when Player 1 starts on a pad, as their hint line does', async () => {
    pads = [pad(0), pad(1)];
    notePadUsed();
    expect(await card()).toContain('Move with the left stick');
  });

  it('keeps the keys when no pad is seated for Player 1', async () => {
    notePadUsed();
    const words = await card();
    expect(words).toContain('Move ');
    expect(words).not.toContain('left stick');
  });
});
