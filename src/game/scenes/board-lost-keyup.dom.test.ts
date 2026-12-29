// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';

beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.restoreAllMocks(); });

/** A Board with ArrowLeft held and stepped once. */
function holding() {
  const m = make();
  m.scene.create(newBoardRun(1));
  const model = (m.scene as unknown as { model: BoardFrameModel }).model;
  model.cursor = { ...model.cursor, x: 6, y: 4 };
  m.press('ArrowLeft');
  m.scene.update(0);
  const x = model.cursor.x;
  /** Frames well past the repeat time: how far the cursor went on by itself. */
  const drift = (): number => {
    for (let t = 1; t <= 5; t++) m.scene.update(t * 250);
    return x - model.cursor.x;
  };
  return { ...m, model, drift };
}

const menu = (cancelled = false): void => {
  const e = new Event('contextmenu', { bubbles: true, cancelable: true });
  if (cancelled) e.preventDefault();
  document.body.dispatchEvent(e);
};

describe('Board: a held direction whose key-up never comes', () => {
  it('stops at a browser menu', () => {
    const b = holding();
    menu();
    expect(b.drift()).toBe(0);
    b.scene.shutdown();
  });

  it('stops when the tab is hidden with no blur', () => {
    const b = holding();
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    expect(b.drift()).toBe(0);
    b.scene.shutdown();
  });

  it('goes on after a cancelled menu, and nothing is heard after shutdown', () => {
    const b = holding();
    menu(true);
    expect(b.drift()).toBeGreaterThan(0);
    const removed = vi.spyOn(window, 'removeEventListener');
    b.scene.shutdown();
    expect(removed.mock.calls.map((c) => c[0])).toEqual(expect.arrayContaining(['contextmenu', 'visibilitychange']));
  });
});
