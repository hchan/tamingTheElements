import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { create } from './pick-input';

let calls: string[];
let off: () => void;

beforeEach(() => {
  calls = [];
  const note = (name: string) => (): void => { calls.push(name); };
  off = create({
    move: (s, dx, dy) => calls.push(`move${String(s)}:${String(dx)},${String(dy)}`),
    pick: note('pick'), cancel: note('cancel'), random: note('random'), fight: note('fight'), escape: note('escape'),
  });
});
afterEach(() => {
  off();
  document.body.replaceChildren();
});

function arrow(code: string, className: string, init: KeyboardEventInit = {}): boolean {
  const b = document.createElement('button');
  b.className = className;
  document.body.append(b);
  const e = new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true, ...init });
  b.dispatchEvent(e);
  return e.defaultPrevented;
}

describe('arrow keys on the hero picker', () => {
  it('on a hero tile they move Player 1 and the page does not scroll', () => {
    const prevented = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].map((c) => arrow(c, 'heroTile'));
    expect(calls).toEqual(['move0:0,-1', 'move0:-1,0', 'move0:0,1', 'move0:1,0']);
    expect(prevented).toEqual([true, true, true, true]);
  });
  it('off the grid, or with Alt (browser Back), they keep their own meaning', () => {
    expect(arrow('ArrowDown', 'menuButton')).toBe(false);
    expect(arrow('ArrowLeft', 'heroTile', { altKey: true })).toBe(false);
    expect(calls).toEqual([]);
  });
});
