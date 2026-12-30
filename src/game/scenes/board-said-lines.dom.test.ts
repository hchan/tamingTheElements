import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { newBoardRun, type BoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';
import type { DrawPoint } from '../app/board-draw';
import { NEXUS, pieceAt, type Piece } from '../../core';

/** A Board that has said its greeting; `key` is one tapped key and its frame. */
function board(run: BoardRun = newBoardRun(1)) {
  const made = make();
  const { scene, emit, press, release } = made;
  scene.create(run);
  let t = 0;
  scene.update(t);
  const model = (scene as unknown as { model: BoardFrameModel }).model;
  const key = (code: string): void => {
    press(code);
    scene.update((t += 300));
    release(code);
    scene.update((t += 300));
  };
  const lines = (): string[] => emit.mock.calls.filter((c) => c[0] === 'board-line').map((c) => String(c[1]));
  return { ...made, model, key, lines };
}
const sideOf = (run: BoardRun, side: 0 | 1): Piece => run.state.pieces.find((p) => p.side === side) as Piece;
const at = (model: BoardFrameModel, x: number, y: number): void => { model.cursor = { ...model.cursor, x, y }; };

describe('Board: an illegal confirm is answered', () => {
  it('says so for an empty square with no hero picked', () => {
    const { model, key, lines } = board();
    at(model, NEXUS, NEXUS);
    key('Enter');
    expect(lines().at(-1)).toBe('No hero here.');
  });

  it('says so for a computer hero with no hero picked', () => {
    const { model, key, lines } = board();
    const theirs = sideOf(model.run, 1);
    at(model, theirs.x, theirs.y);
    key('Enter');
    expect(lines().at(-1)).toBe('That is a computer hero.');
  });

  it('says so for a square the picked hero cannot reach, and keeps the hero picked', () => {
    const { model, key, lines } = board();
    const mine = sideOf(model.run, 0);
    at(model, mine.x, mine.y);
    key('Enter');
    at(model, NEXUS, NEXUS + 3);
    expect(pieceAt(model.run.state, NEXUS, NEXUS + 3)).toBeUndefined();
    key('Enter');
    expect(lines().at(-1)).toMatch(/ cannot move there\.$/);
    expect(model.cursor.selected).toBe(mine.id);
  });
});

describe('Board: a resumed game says who holds the Nexus', () => {
  it.each([[0, 'You have'], [1, 'The computer has']] as const)('names side %i', (side, who) => {
    const run = newBoardRun(1);
    Object.assign(sideOf(run, side), { x: NEXUS, y: NEXUS });
    run.state.hold[side] = 2;
    const { lines } = board({ ...run, resumed: true });
    expect(lines().at(-1)).toBe(`Game resumed, round 1. Your turn. ${who} held the Nexus for 2 turns of 3.`);
  });
});

describe('Board: a fight onto a power point', () => {
  const fought = async (attackerWins: boolean): Promise<string> => {
    const { scene, model, key, lines } = board();
    scene.fightRunner = () => Promise.resolve({ attackerWins, attackerHp: 1, defenderHp: 1 });
    const mine = sideOf(model.run, 0);
    const theirs = sideOf(model.run, 1);
    Object.assign(mine, { x: 2, y: NEXUS });
    Object.assign(theirs, { x: 3, y: NEXUS });
    (scene as unknown as { points: DrawPoint[] }).points = [{ x: 3, y: NEXUS, element: 'fire' }];
    at(model, mine.x, mine.y);
    key('Enter');
    key('ArrowRight');
    key('Enter');
    await Promise.resolve();
    await Promise.resolve();
    return lines().find((l) => l.includes(' beats ')) ?? '';
  };

  it('says the winning attacker holds it', async () => {
    expect(await fought(true)).toMatch(/health left\. \w+ holds a fire power point, plus 1 reach\.$/);
  });

  it('says nothing of it when the attacker loses and does not move there', async () => {
    expect(await fought(false)).toMatch(/health left\.$/);
  });
});
