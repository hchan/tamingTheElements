import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import type { Board } from './Board';
import { make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';

function pad(...down: number[]): void {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, axes: [0, 0], buttons }] });
}

const scenes: Board[] = [];
beforeEach(() => { localStorage.clear(); pad(); });
afterEach(() => {
  for (const s of scenes.splice(0)) s.shutdown();
  vi.unstubAllGlobals();
});

/** A game the player has just given up, its end card drawn at 32 ms. */
function ended() {
  const run = newBoardRun(1);
  const m = make();
  m.scene.create(run);
  scenes.push(m.scene);
  for (const at of [0, 16]) {
    m.press('Backspace');
    m.scene.update(at);
    m.release('Backspace');
    m.scene.update(at + 8);
  }
  m.scene.update(32);
  const leave = vi.fn();
  (m.scene as unknown as { leave: () => void }).leave = leave;
  const current = () => (m.scene as unknown as { model: BoardFrameModel }).model.run;
  return { ...m, run, leave, current };
}

/** A press every 150 ms, as a player still attacking does. */
function mash(b: ReturnType<typeof ended>, down: () => void, up: () => void): void {
  for (let at = 182; at < 2000; at += 150) {
    down();
    b.scene.update(at);
    up();
    b.scene.update(at + 75);
  }
}

describe('Board end card after a mashed fight', () => {
  it.each(['Enter', 'Escape'])('mashed %s neither starts a new game nor leaves', (key) => {
    const b = ended();
    mash(b, () => { b.press(key); }, () => { b.release(key); });
    expect(b.current()).toBe(b.run);
    expect(b.leave).not.toHaveBeenCalled();
  });

  it.each([0, 1])('mashed pad button %i neither starts a new game nor leaves', (button) => {
    const b = ended();
    mash(b, () => { pad(button); }, () => { pad(); });
    expect(b.current()).toBe(b.run);
    expect(b.leave).not.toHaveBeenCalled();
  });

  it('a press after the keys have rested starts the new game', () => {
    const b = ended();
    mash(b, () => { b.press('Enter'); }, () => { b.release('Enter'); });
    b.press('Enter');
    b.scene.update(3000);
    expect(b.current()).not.toBe(b.run);
  });
});
