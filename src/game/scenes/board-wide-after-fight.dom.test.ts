/** A fight's Arena widens the game on a wide window and leaves it so: the Board must redraw its floor and HUD with the pieces. */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { contestFor, make } from './board-scene-testkit';
import { screenBoard } from '../app/board-layout';
import { newBoardRun } from '../app/board-run';

afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

type Spy = { mock: { calls: unknown[][] }; mockClear(): void };

describe('the Board after a fight that widened the game', () => {
  it.each([
    ['the result card', false],
    ['the end card', true],
  ])('draws the floor art under the pieces behind %s', async (_name, last) => {
    const { scene, press, release, gfx } = make({ art: true });
    const run = newBoardRun(7);
    const { piece, targets } = contestFor(run);
    const target = targets[0] as (typeof targets)[number];
    // The last enemy, so that winning the fight ends the game.
    if (last) run.state.pieces = run.state.pieces.filter((p) => p.side === piece.side || p.id === target.targetId);
    const parts = scene as unknown as { scale: { width: number; height: number }; add: { image: Spy }; model: { cursor: { x: number; y: number } } };
    scene.fightRunner = () => {
      parts.scale.width = 1000; // the Arena's wide view, which stays after it
      return Promise.resolve({ attackerWins: true, attackerHp: 30, defenderHp: 0 });
    };
    scene.create(run);
    let now = 0;
    const tap = (code: string): void => { press(code); scene.update(now += 16); release(code); scene.update(now += 16); };
    const walk = (x: number, y: number): void => {
      for (let i = 0; i < 20 && (parts.model.cursor.x !== x || parts.model.cursor.y !== y); i++) {
        const dx = Math.sign(x - parts.model.cursor.x);
        tap(dx !== 0 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : y > parts.model.cursor.y ? 'ArrowDown' : 'ArrowUp');
      }
    };
    walk(piece.x, piece.y);
    tap('Enter');
    walk(target.x, target.y);
    parts.add.image.mockClear();
    gfx.strokeRect.mockClear();
    press('Enter');
    scene.update(now += 16);
    await new Promise((r) => { queueMicrotask(() => { queueMicrotask(() => { r(undefined); }); }); });
    scene.update(now += 16);

    const board = screenBoard(1000, 600).board;
    // The squares were redrawn at the new width ...
    expect(gfx.strokeRect.mock.calls.some((c) => c[0] === board.x)).toBe(true);
    // ... so the floor art (the backdrop is centred on the view, the floor rings on the squares) must be too.
    const floors = parts.add.image.mock.calls.filter((c) => c[2] !== 'bg:stars' && Math.abs((c[1] as number) - 300) < 1);
    expect(floors.length).toBeGreaterThan(0);
    expect(floors.map((c) => c[0])).toEqual(floors.map(() => board.x + board.w / 2));
    scene.shutdown();
  });
});
