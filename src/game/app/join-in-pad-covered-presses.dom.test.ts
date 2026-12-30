// @vitest-environment happy-dom
/**
 * The second pad's hero picker while the pause screen or a covering notice is over it: a press the cover saw any part of is
 * no choice afterwards. Seeded random runs of presses and covers, against that one rule.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetPadUsed, notePadUsed } from '../platform/input/pad-used';
import { DEFAULT_PICK } from './arcade-pick';
import { JOIN_IN_ID, mountJoinIn } from './join-in-screen';

vi.mock('../a11y/pause-dialog', () => ({ isPauseDialogOpen: () => false }));

const A = 0;
const B = 1;
const START = 9;

interface FakePad { index: number; id: string; connected: boolean; axes: number[]; buttons: { pressed: boolean; value: number }[] }
const fakePad = (index: number): FakePad => ({ index, id: `pad ${String(index)}`, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
let pads: FakePad[] = [];
const hold = (button: number, on: boolean): void => {
  const b = pads[1]?.buttons[button];
  if (!b) throw new Error('no such button');
  b.pressed = on;
};
const frame = (): void => { vi.advanceTimersByTime(20); };
const cleanups: (() => void)[] = [];

function open(): { onJoin: ReturnType<typeof vi.fn>; picking: () => boolean } {
  const host = document.createElement('div');
  document.body.append(host);
  const onJoin = vi.fn();
  const off = mountJoinIn(host, [DEFAULT_PICK.player, DEFAULT_PICK.enemy], (h) => h, onJoin);
  cleanups.push(() => { off(); host.remove(); });
  hold(START, true);
  frame();
  hold(START, false);
  frame();
  return { onJoin, picking: () => host.querySelector(`#${JOIN_IN_ID} button`) !== null };
}

function cover(kind: 'pause' | 'notice'): HTMLElement {
  const box = document.createElement('div');
  if (kind === 'pause') box.setAttribute('aria-modal', 'true');
  else box.dataset['padCover'] = '';
  document.body.append(box);
  cleanups.push(() => { box.remove(); });
  return box;
}

/** A small seeded generator (mulberry32): the same runs every time. */
function seeded(seed: number): (n: number) => number {
  let s = seed;
  return (n) => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  Object.defineProperty(navigator, 'getGamepads', { value: () => pads, configurable: true });
  resetPadUsed();
  notePadUsed();
  pads = [fakePad(0), fakePad(1)];
});
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  vi.useRealTimers();
});

describe('the joining pad under a cover', () => {
  for (const kind of ['pause', 'notice'] as const) {
    for (const [name, button] of [['A', A], ['B', B]] as const) {
      it(`does not act on ${name} let go under the ${kind}, after it has gone`, () => {
        const s = open();
        hold(button, true);
        frame();
        const box = cover(kind);
        frame();
        hold(button, false);
        frame();
        box.remove();
        frame();
        expect(s.picking()).toBe(true);
        expect(s.onJoin).not.toHaveBeenCalled();
      });

      it(`does not act on ${name} pressed under the ${kind} and held on past it`, () => {
        const s = open();
        const box = cover(kind);
        frame();
        hold(button, true);
        frame();
        box.remove();
        frame();
        hold(button, false);
        frame();
        expect(s.picking()).toBe(true);
        expect(s.onJoin).not.toHaveBeenCalled();
      });
    }
  }

  it('acts exactly on the presses no cover saw, over seeded random runs', () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const c of cleanups.splice(0)) c();
      resetPadUsed();
      notePadUsed();
      pads = [fakePad(0), fakePad(1)];
      const rand = seeded(seed);
      const s = open();
      const down = [false, false];
      const clean = [false, false];
      let box: HTMLElement | undefined;
      for (let step = 0; step < 40 && s.picking(); step++) {
        const what = rand(3);
        let expected = false;
        if (what === 2) {
          if (box) box.remove();
          box = box ? undefined : cover(rand(2) === 0 ? 'pause' : 'notice');
          if (box) clean.fill(false);
        } else {
          down[what] = !down[what];
          hold(what === 0 ? A : B, down[what]);
          expected = !down[what] && clean[what] === true && !box;
          clean[what] = down[what] && !box;
        }
        frame();
        const acted = !s.picking() || s.onJoin.mock.calls.length > 0;
        expect(acted, `seed ${String(seed)} step ${String(step)}`).toBe(expected);
        if (acted) break;
      }
    }
  });
});
