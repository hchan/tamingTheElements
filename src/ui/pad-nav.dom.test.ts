import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { claimPad } from '../game/platform/input/pad-owner';
import { createPadNav, padOnOtherControls, REPEAT_DELAY_MS, REPEAT_MS, SETTLE_MS } from './pad-nav';

const A = 0;
const B = 1;
const LB = 4;
const RB = 5;
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;

let down: number[] = [];
let stick = [0, 0];
let now = 0;
let poll: (nowMs: number) => void;

beforeEach(() => {
  down = [];
  stick = [0, 0];
  now = 0;
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: () => [{ index: 0, connected: true, axes: stick, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 })) }],
  });
  poll = createPadNav(document);
});
afterEach(() => {
  document.body.replaceChildren();
});

const tick = (ms = 16): void => {
  now += ms;
  poll(now);
};
/** A press and release, with the extra poll a move waits for. */
const press = (button: number): void => {
  down = [button];
  tick();
  down = [];
  tick();
};
const page = (html: string): void => {
  document.body.innerHTML = html;
  tick();
};
const focused = (): string => document.activeElement?.id ?? '';
const byId = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
const inputById = (id: string): HTMLInputElement => byId(id) as HTMLInputElement;
const clicks = (): string[] => {
  const seen: string[] = [];
  document.body.addEventListener('click', (e) => seen.push((e.target as HTMLElement).id));
  return seen;
};

const MENU = '<h1 tabindex="-1">Menu</h1><a id="one" href="#a">One</a><button id="two">Two</button><button id="three">Three</button>';

describe('pad menu keys', () => {
  it('moves with the d-pad and the left stick, wrapping', () => {
    page(MENU);
    press(DOWN);
    expect(focused()).toBe('one');
    press(DOWN);
    press(RIGHT);
    expect(focused()).toBe('three');
    press(DOWN);
    expect(focused()).toBe('one');
    press(UP);
    expect(focused()).toBe('three');
    stick = [0, -1];
    tick();
    stick = [0, 0];
    tick();
    expect(focused()).toBe('two');
  });

  it('goes on from a focused heading', () => {
    page(MENU);
    document.querySelector('h1')?.focus();
    press(DOWN);
    expect(focused()).toBe('one');
  });

  it('repeats while held', () => {
    page(MENU);
    down = [DOWN];
    tick();
    tick();
    expect(focused()).toBe('one');
    tick(REPEAT_DELAY_MS);
    tick();
    expect(focused()).toBe('two');
    tick(REPEAT_MS);
    tick();
    expect(focused()).toBe('three');
  });

  it('A activates on release, and only the control it was pressed on', () => {
    page(MENU);
    const seen = clicks();
    byId('two').focus();
    down = [A];
    tick();
    expect(seen).toEqual([]);
    down = [];
    tick();
    expect(seen).toEqual(['two']);
    down = [A];
    tick();
    byId('three').focus(); // the page changed under a held button
    down = [];
    tick();
    expect(seen).toEqual(['two']);
  });

  it('A with nothing focused only focuses the first control', () => {
    page(MENU);
    const seen = clicks();
    press(A);
    expect([focused(), seen]).toEqual(['one', []]);
  });

  it('ignores buttons already held when the pad is first seen', () => {
    const fresh = createPadNav(document);
    document.body.innerHTML = MENU;
    byId('two').focus();
    const seen = clicks();
    down = [A, DOWN];
    fresh(1);
    fresh(2);
    down = [];
    fresh(3);
    expect([focused(), seen]).toEqual(['two', []]);
  });

  it('B in the chat box closes the chat, it does not leave the screen', () => {
    page('<a href="#a" id="back">Back</a><div data-keep-focus><input type="text" id="chat"></div>');
    const keys: string[] = [];
    const heard = (e: KeyboardEvent): void => { keys.push((e.target as HTMLElement).id); };
    document.addEventListener('keydown', heard);
    byId('chat').focus();
    press(B);
    document.removeEventListener('keydown', heard);
    expect(keys).toEqual(['chat']);
  });

  it('B is the Escape key', () => {
    page(`${MENU}<select id="sel"><option>x</option></select>`);
    const keys: string[] = [];
    document.addEventListener('keydown', (e) => keys.push(`${e.code} ${(e.target as HTMLElement).id || (e.target as HTMLElement).tagName}`));
    byId('two').focus();
    press(B);
    byId('sel').focus();
    press(B);
    expect(keys).toEqual(['Escape two', 'Escape BODY']);
  });

  it('left and right change radio groups, sliders and lists; A ticks a box', () => {
    page(
      '<input type="radio" name="g" id="r1" checked><input type="radio" name="g" id="r2">' +
        '<div role="radiogroup"><button role="radio" id="s1">1</button><button role="radio" id="s2" tabindex="-1">2</button></div>' +
        '<input type="range" id="vol" min="0" max="10" step="5" value="5"><select id="sel"><option>x</option><option>y</option></select>' +
        '<input type="checkbox" id="box">',
    );
    const seen = clicks();
    const changes: string[] = [];
    document.body.addEventListener('change', (e) => changes.push((e.target as HTMLElement).id));
    byId('r1').focus();
    press(RIGHT);
    expect([focused(), inputById('r2').checked]).toEqual(['r2', true]);
    byId('s1').focus();
    press(RIGHT);
    expect([focused(), seen.at(-1)]).toEqual(['s2', 's2']);
    // happy-dom has no range stepping of its own.
    const vol = inputById('vol');
    vol.stepUp = () => { vol.value = String(Number(vol.value) + 5); };
    vol.stepDown = () => { vol.value = String(Number(vol.value) - 5); };
    vol.focus();
    press(RIGHT);
    expect(vol.value).toBe('10');
    press(LEFT);
    press(LEFT);
    expect(vol.value).toBe('0');
    byId('sel').focus();
    press(RIGHT);
    expect((byId('sel') as HTMLSelectElement).value).toBe('y');
    press(A);
    expect((byId('sel') as HTMLSelectElement).value).toBe('x');
    byId('box').focus();
    press(A);
    expect(inputById('box').checked).toBe(true);
    expect(changes).toContain('vol');
    expect(changes).toContain('sel');
  });

  it('stands down in a fight, then waits before taking presses again', () => {
    page(`${MENU}<div id="pauseOverlay" hidden><div aria-modal="true"><button id="resume">Resume</button></div></div>`);
    const seen = clicks();
    byId('two').focus();
    press(DOWN);
    press(A);
    expect([focused(), seen]).toEqual(['two', []]);
    byId('pauseOverlay').remove();
    press(A);
    expect(seen).toEqual([]);
    tick(SETTLE_MS);
    press(A);
    expect(seen).toEqual(['two']);
  });

  it('moves inside an open dialog only, at once', () => {
    page(`${MENU}<div id="pauseOverlay" hidden><div aria-modal="true"><button id="resume">Resume</button><button id="quit">Quit</button></div></div>`);
    const seen = clicks();
    const keys: string[] = [];
    document.addEventListener('keydown', (e) => keys.push(e.code));
    byId('pauseOverlay').hidden = false;
    byId('resume').focus();
    press(DOWN);
    expect(focused()).toBe('quit');
    press(DOWN);
    expect(focused()).toBe('resume');
    press(A);
    press(B);
    expect([seen, keys]).toEqual([['resume'], ['Escape']]);
  });

  it('stands down while something else has claimed the pad', () => {
    page(MENU);
    byId('two').focus();
    const release = claimPad();
    press(DOWN);
    expect(focused()).toBe('two');
    release();
    release();
    tick();
    tick(SETTLE_MS);
    press(DOWN);
    expect(focused()).toBe('three');
  });

  it('online: navigates the end panel over the finished arena, not the live match', () => {
    page('<div class="onlineScreen onlineQuick onlineLive"><button id="again">Play again</button></div><div id="pauseOverlay" hidden></div>');
    press(DOWN);
    expect(focused()).toBe('');
    document.querySelector('.onlineQuick')?.classList.remove('onlineLive');
    tick();
    tick(SETTLE_MS);
    press(DOWN);
    expect(focused()).toBe('again');
  });

  const PICKER =
    '<h1 tabindex="-1">Versus</h1><div class="rosterPick"><button class="heroTile" id="t1">1</button><button class="heroTile vsCursor1" id="t2">2</button></div>' +
    '<button id="fight">Fight</button><a id="back" href="#main">Back</a>';

  it('leaves the hero grid to the picker, and steps past it with LB and RB', () => {
    page(PICKER);
    const seen = clicks();
    document.querySelector('h1')?.focus();
    press(DOWN);
    press(A);
    expect([focused(), seen]).toEqual(['', []]);
    expect(padOnOtherControls()).toBe(false);
    press(RB);
    expect(focused()).toBe('t2'); // the whole grid is one stop, entered at Player 1's cursor
    press(RB);
    expect(focused()).toBe('fight');
    expect(padOnOtherControls()).toBe(true);
    press(RIGHT);
    expect(focused()).toBe('back');
    press(LB);
    press(A);
    expect(seen).toEqual(['fight']);
    press(LB);
    expect(focused()).toBe('t2');
  });
});
