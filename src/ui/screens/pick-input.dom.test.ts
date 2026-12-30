import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { create, type PickInputHandlers } from './pick-input';

interface Pad {
  connected?: boolean;
  axes: number[];
  buttons: { pressed: boolean }[];
}
const mkPad = (): Pad => ({ axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) });
const press = (p: Pad, b: number, on: boolean): void => {
  const btn = p.buttons[b];
  if (btn) btn.pressed = on;
};

let calls: string[];
let off: () => void;
let frames: (() => void)[];
let pads: (Pad | null)[];

const handlers = (): PickInputHandlers => ({
  move: (s, dx, dy) => calls.push(`move${String(s)}:${String(dx)},${String(dy)}`),
  pick: (s) => calls.push(`pick${String(s)}`),
  cancel: (s) => calls.push(`cancel${String(s)}`),
  random: (s) => calls.push(`random${String(s)}`),
  fight: () => calls.push('fight'),
  escape: () => calls.push('escape'),
});

function key(code: string, init: KeyboardEventInit = {}, target: EventTarget = document.body): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
}
const frame = (): void => {
  frames.shift()?.();
};

beforeEach(() => {
  calls = [];
  frames = [];
  pads = [null, null];
  vi.stubGlobal('requestAnimationFrame', (cb: () => void) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => pads });
  off = create(handlers());
});
afterEach(() => {
  off();
  vi.unstubAllGlobals();
});

describe('pick-input keys', () => {
  it('maps P1 keys', () => {
    for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyQ', 'KeyE']) key(c);
    expect(calls).toEqual(['move0:0,-1', 'move0:-1,0', 'move0:0,1', 'move0:1,0', 'pick0', 'cancel0', 'random0']);
  });
  it('maps P2 keys', () => {
    for (const c of ['KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyU', 'KeyO', 'KeyP']) key(c);
    expect(calls).toEqual(['move1:0,-1', 'move1:-1,0', 'move1:0,1', 'move1:1,0', 'pick1', 'cancel1', 'random1']);
  });
  it('Escape goes to the menu once, not on repeat', () => {
    key('Escape');
    key('Escape', { repeat: true });
    expect(calls).toEqual(['escape']);
  });
  it('Escape from a focused button still leaves, but not from a form field or with a modifier', () => {
    const b = document.body.appendChild(document.createElement('button'));
    const inp = document.body.appendChild(document.createElement('input'));
    key('Escape', {}, b);
    expect(calls).toEqual(['escape']);
    key('Escape', {}, inp);
    key('Escape', { ctrlKey: true }, b);
    key('Escape', { shiftKey: true }, b);
    expect(calls).toEqual(['escape']);
    b.remove();
    inp.remove();
  });
  it('Enter is not intercepted, so a focused control keeps its native activation', () => {
    const b = document.body.appendChild(document.createElement('button'));
    const e = key('Enter', {}, b);
    expect(e.defaultPrevented).toBe(false);
    expect(calls).toEqual([]);
    b.remove();
  });
  it('repeat only repeats moves', () => {
    key('KeyW', { repeat: true });
    key('Space', { repeat: true });
    key('KeyQ', { repeat: true });
    expect(calls).toEqual(['move0:0,-1']);
  });
  it('ignores modifiers', () => {
    key('KeyW', { ctrlKey: true });
    key('KeyW', { metaKey: true });
    key('KeyW', { altKey: true });
    key('KeyW', { shiftKey: true });
    expect(calls).toEqual([]);
  });
  it('ignores events another handler already prevented', () => {
    const stop = (e: Event): void => {
      e.preventDefault();
    };
    window.addEventListener('keydown', stop, { capture: true, once: true });
    key('KeyW');
    expect(calls).toEqual([]);
  });
  it('ignores select, input and textarea targets', () => {
    for (const tag of ['select', 'input', 'textarea']) {
      const t = document.body.appendChild(document.createElement(tag));
      key('KeyW', {}, t);
      t.remove();
    }
    expect(calls).toEqual([]);
  });
  it('leaves Space to a focused button or link but not other keys', () => {
    const b = document.body.appendChild(document.createElement('button'));
    const a = document.body.appendChild(document.createElement('a'));
    const sp = key('Space', {}, b);
    key('Space', {}, a);
    key('KeyD', {}, b);
    expect(sp.defaultPrevented).toBe(false);
    expect(calls).toEqual(['move0:1,0']);
    b.remove();
    a.remove();
  });
  it('prevents default on handled keys and ignores unmapped ones', () => {
    expect(key('KeyW').defaultPrevented).toBe(true);
    expect(key('KeyZ').defaultPrevented).toBe(false);
    expect(calls).toEqual(['move0:0,-1']);
  });
});

describe('pick-input pads', () => {
  it('pad 0 is P1, pad 1 is P2, edge-triggered', () => {
    const p0 = mkPad();
    const p1 = mkPad();
    pads = [p0, p1];
    frame();
    press(p0, 0, true);
    press(p1, 1, true);
    frame();
    frame();
    expect(calls).toEqual(['pick0', 'cancel1']);
    press(p0, 0, false);
    frame();
    press(p0, 0, true);
    frame();
    expect(calls).toEqual(['pick0', 'cancel1', 'pick0']);
  });
  it('buttons already down at mount do not fire until released and pressed again', () => {
    const p = mkPad();
    press(p, 0, true);
    press(p, 9, true);
    pads = [p, null];
    off();
    frames = [];
    off = create(handlers());
    frame();
    expect(calls).toEqual([]);
    press(p, 0, false);
    press(p, 9, false);
    frame();
    press(p, 0, true);
    frame();
    expect(calls).toEqual(['pick0']);
  });
  it.each([['A', 0], ['B', 1], ['Y', 3], ['Start', 9], ['D-pad', 15]])('%s held on a pad first listed while the picker is up does nothing until pressed again', (_, button) => {
    const late = mkPad();
    press(late, button, true);
    pads = [mkPad(), late];
    frame();
    frame();
    expect(calls).toEqual([]);
    press(late, button, false);
    frame();
    press(late, button, true);
    frame();
    expect(calls).toHaveLength(1);
  });
  it('D-pad, stick, Y and Start', () => {
    const p = mkPad();
    pads = [p, null];
    frame();
    press(p, 12, true);
    frame();
    press(p, 12, false);
    p.axes[0] = 0.9;
    frame();
    p.axes[0] = 0.3;
    p.axes[1] = 0.7;
    frame();
    p.axes[1] = 0;
    press(p, 3, true);
    press(p, 9, true);
    frame();
    expect(calls).toEqual(['move0:0,-1', 'move0:1,0', 'move0:0,1', 'random0', 'fight']);
  });
  it('slots count connected pads like the match: [null, padA] makes A be P1', () => {
    const p = mkPad();
    pads = [null, p];
    frame();
    press(p, 0, true);
    frame();
    frame();
    expect(calls).toEqual(['pick0']);
  });
  it('a disconnected stale pad fires nothing', () => {
    const p = { ...mkPad(), connected: false };
    pads = [p, null];
    press(p, 0, true);
    frame();
    frame();
    expect(calls).toEqual([]);
  });
  it('a missing pad is skipped', () => {
    frame();
    frame();
    expect(calls).toEqual([]);
  });
});

describe('pick-input off', () => {
  it('stops keys and the pad poll', () => {
    off();
    key('KeyW');
    const p = mkPad();
    pads = [p, null];
    press(p, 0, true);
    frame();
    expect(calls).toEqual([]);
    expect(frames).toEqual([]);
  });
});

describe('pick-input targets', () => {
  it('Space on a stack row or grid tile picks from the cursor; on a plain button it stays native', () => {
    const row = document.createElement('button');
    row.className = 'tsRow';
    const plain = document.createElement('button');
    document.body.append(row, plain);
    const e1 = key('Space', {}, row);
    expect(calls).toEqual(['pick0']);
    expect(e1.defaultPrevented).toBe(true);
    key('Space', {}, plain);
    expect(calls).toEqual(['pick0']);
    const tile = document.createElement('button');
    tile.className = 'heroTile';
    document.body.append(tile);
    key('Space', {}, tile);
    expect(calls).toEqual(['pick0', 'pick0']);
    tile.remove();
    row.remove();
    plain.remove();
  });
  it('a <summary> keeps Space so the key fold opens', () => {
    const sum = document.createElement('summary');
    document.body.append(sum);
    const e = key('Space', {}, sum);
    expect(calls).toEqual([]);
    expect(e.defaultPrevented).toBe(false);
    sum.remove();
  });
});

describe('pick-input pad slots stay pinned to Gamepad.index', () => {
  it('after pad A unplugs, pad B keeps driving side 1 and side 0 gets nothing', () => {
    off();
    const padA = { ...mkPad(), index: 0 };
    const padB = { ...mkPad(), index: 1 };
    pads = [padA, padB];
    off = create(handlers());
    frame();
    pads = [null, padB];
    press(padB, 0, true);
    frame();
    expect(calls).toEqual(['pick1']);
  });
  it.each([['A', 0], ['B', 1], ['Start', 9]])('%s held as a plugged-back pad appears does nothing until pressed again', (_, button) => {
    off();
    const padA = { ...mkPad(), index: 0 };
    pads = [padA, null];
    off = create(handlers());
    frame();
    pads = [null, null];
    frame();
    const back = { ...mkPad(), index: 0 };
    press(back, button, true);
    pads = [back, null];
    frame();
    frame();
    expect(calls).toEqual([]);
    press(back, button, false);
    frame();
    press(back, button, true);
    frame();
    expect(calls).toHaveLength(1);
  });
  it('a pad that comes back under another index keeps its side', () => {
    off();
    const padA = { ...mkPad(), index: 0 };
    const padB = { ...mkPad(), index: 1 };
    pads = [padA, padB];
    off = create(handlers());
    frame();
    pads = [null, padB];
    frame();
    const back = { ...mkPad(), index: 2 };
    pads = [null, padB, back];
    frame();
    press(back, 0, true);
    frame();
    expect(calls).toEqual(['pick0']);
  });
});
