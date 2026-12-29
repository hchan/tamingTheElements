// @vitest-environment happy-dom
/**
 * The friend's hero picker opens during Player 1's fight (and on its results), with a hero button focused. Player 1 is still
 * fighting: nothing they press may choose the friend's hero, and their attack keys stay theirs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Cmd, type ObservationView } from '@core/index';
import { createPadNav } from '@ui/pad-nav';
import { KeyboardAgent } from '../input/keyboard-agent';
import { DEFAULT_BINDINGS, SF_PRESET_BINDINGS, setBindings, type Bindings } from '../platform/input/bindings';
import { notePadUsed, resetPadUsed } from '../platform/input/pad-used';
import { PAD_DEADZONE_DEFAULT, setPadDeadzone, setPadOverrides } from '../platform/input/pad-bindings';
import { DEFAULT_PICK } from './arcade-pick';
import { JOIN_IN_ID, mountJoinIn, type JoinInPlace } from './join-in-screen';

const heroes = [DEFAULT_PICK.player, DEFAULT_PICK.enemy] as const;
const cleanups: (() => void)[] = [];

interface FakePad { index: number; id: string; connected: boolean; axes: number[]; buttons: { pressed: boolean; value: number }[] }
const fakePad = (index: number): FakePad => ({ index, id: `pad ${String(index)}`, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
let pads: FakePad[] = [];
const hold = (n: number, button: number, on: boolean): void => {
  const b = pads[n]?.buttons[button];
  if (!b) throw new Error('no such button');
  b.pressed = on;
  b.value = on ? 1 : 0;
};

beforeEach(() => {
  vi.useFakeTimers();
  pads = [];
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  resetPadUsed();
  setPadOverrides({});
  setPadDeadzone(PAD_DEADZONE_DEFAULT);
  setBindings(DEFAULT_BINDINGS);
});
afterEach(() => {
  for (const off of cleanups.splice(0).reverse()) off();
  setBindings(DEFAULT_BINDINGS);
  document.body.replaceChildren();
  vi.useRealTimers();
});

function join(place: JoinInPlace = 'fight') {
  const host = document.createElement('div');
  document.body.append(host);
  const onJoin = vi.fn();
  cleanups.push(mountJoinIn(host, heroes, (h) => h, onJoin, place));
  const root = (): HTMLElement => host.querySelector<HTMLElement>(`#${JOIN_IN_ID}`) ?? document.createElement('div');
  const tiles = (): HTMLButtonElement[] => [...root().querySelectorAll('button')];
  return { onJoin, root, tiles };
}

/** Player 1's keys in the fight, listening where the Arena listens. */
function playerOne(bindings: Bindings): KeyboardAgent {
  const agent = new KeyboardAgent({ capturable: () => true, cheatsEnabled: false, arcade: true, bindings });
  cleanups.push(agent.attach(window));
  return agent;
}

/** A key as a browser gives it: Enter clicks a focused button as it goes down, Space as it comes up, unless the page said no. */
function down(code: string, repeat = false): void {
  const target = document.activeElement ?? document.body;
  const key = code === 'Space' ? ' ' : code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
  const e = new KeyboardEvent('keydown', { code, key, repeat, bubbles: true, cancelable: true });
  target.dispatchEvent(e);
  if (!e.defaultPrevented && code === 'Enter' && target instanceof HTMLButtonElement) target.click();
}
function up(code: string): void {
  const target = document.activeElement ?? document.body;
  const e = new KeyboardEvent('keyup', { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true });
  target.dispatchEvent(e);
  if (!e.defaultPrevented && code === 'Space' && target instanceof HTMLButtonElement) target.click();
}
const press = (code: string): void => {
  down(code);
  up(code);
};

const sees = (agent: KeyboardAgent): number => agent.observe({} as ObservationView);

describe('Player 1 keeps fighting while a friend picks a hero', () => {
  it.each([['Space', Cmd.primary], ['Enter', Cmd.secondary]] as const)('%s takes no hero and still attacks', (code, cmd) => {
    const agent = playerOne(DEFAULT_BINDINGS);
    const s = join();
    press('KeyJ');
    expect(document.activeElement).toBe(s.tiles()[0]);
    down(code);
    expect(sees(agent) & cmd).toBe(cmd);
    up(code);
    expect(s.onJoin).not.toHaveBeenCalled();
  });

  it('a held or repeating Enter takes no hero', () => {
    const s = join();
    press('KeyJ');
    down('Enter', true);
    down('Enter', true);
    expect(s.onJoin).not.toHaveBeenCalled();
  });

  it('a friend at the keyboard moves with J and L and picks with U, and the box says so', () => {
    const s = join();
    press('KeyJ');
    expect(s.root().textContent).toContain('Pick your hero (J and L move, U picks)');
    press('KeyL');
    expect(document.activeElement).toBe(s.tiles()[1]);
    press('KeyJ');
    expect(document.activeElement).toBe(s.tiles()[0]);
    press('KeyL');
    down('KeyU', true);
    expect(s.onJoin).not.toHaveBeenCalled();
    press('KeyU');
    expect(s.onJoin).toHaveBeenCalledWith(heroes[1]);
  });

  it('with the fighting-game layout the friend gets keys Player 1 does not use', () => {
    setBindings(SF_PRESET_BINDINGS);
    const s = join();
    press('KeyB');
    expect(s.root().textContent).toContain('T and G move, B picks');
    press('KeyU'); // Player 1's weather call
    press('KeyL'); // Player 1's dash
    expect(s.onJoin).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(s.tiles()[0]);
    press('KeyG');
    press('KeyB');
    expect(s.onJoin).toHaveBeenCalledWith(heroes[1]);
  });

  it('Enter is the friend\'s when Player 1 plays by gamepad', () => {
    pads = [fakePad(0)];
    notePadUsed();
    const s = join();
    press('KeyJ');
    press('Enter');
    expect(s.onJoin).toHaveBeenCalledWith(heroes[0]);
  });

  it('on the results, A on Player 1\'s pad takes no hero for a friend on the second pad', () => {
    pads = [fakePad(0), fakePad(1)];
    notePadUsed();
    const s = join('results');
    const nav = createPadNav(document);
    let now = 0;
    const both = (): void => {
      nav((now += 20));
      vi.advanceTimersByTime(20);
    };
    const tap = (n: number, button: number): void => {
      hold(n, button, true);
      both();
      hold(n, button, false);
      both();
      both();
    };
    both();
    tap(1, 9);
    expect(document.activeElement).toBe(s.tiles()[0]);
    tap(0, 0);
    expect(s.onJoin).not.toHaveBeenCalled();
    tap(1, 0);
    expect(s.onJoin).toHaveBeenCalledWith(heroes[0]);
  });

  it('a friend who came by the keyboard is not chosen for by Player 1\'s pad either', () => {
    pads = [fakePad(0)];
    notePadUsed();
    const s = join('results');
    const nav = createPadNav(document);
    let now = 0;
    nav((now += 20));
    press('KeyJ');
    for (const on of [true, false, false]) {
      hold(0, 0, on);
      nav((now += 20));
    }
    expect(s.onJoin).not.toHaveBeenCalled();
  });
});
