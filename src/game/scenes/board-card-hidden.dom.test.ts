// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';

beforeEach(() => { localStorage.clear(); });
afterEach(() => { vi.restoreAllMocks(); });

/** A Board showing the result card of a contest, first drawn at time 0. */
function showingCard() {
  const m = make();
  m.scene.create(newBoardRun(1));
  const s = m.scene as unknown as { testContest: (attackerWins: boolean) => boolean; cardText: unknown };
  expect(s.testContest(true)).toBe(true);
  m.scene.update(0);
  return { ...m, shown: (): boolean => s.cardText !== undefined };
}

describe('Board: a contest result card while the player is away', () => {
  it('is still up on return to a hidden tab, then has its full time', () => {
    const b = showingCard();
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    b.scene.update(60_000); // the first frame back: no frames ran while hidden
    expect(b.shown()).toBe(true);
    b.scene.update(67_900);
    expect(b.shown()).toBe(true);
    b.scene.update(68_100);
    expect(b.shown()).toBe(false);
    b.scene.shutdown();
  });

  it('is still up after a sleep that sent no blur and no hidden-tab event', () => {
    let wall = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => wall);
    const b = showingCard();
    wall += 600_000;
    b.scene.update(60_000);
    expect(b.shown()).toBe(true);
    wall += 8100;
    b.scene.update(68_100);
    expect(b.shown()).toBe(false);
    b.scene.shutdown();
  });

  it('still goes by itself for a player who stays', () => {
    const b = showingCard();
    b.scene.update(8100);
    expect(b.shown()).toBe(false);
    b.scene.shutdown();
  });
});
