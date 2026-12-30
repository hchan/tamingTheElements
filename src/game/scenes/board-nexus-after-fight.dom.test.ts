import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';
import { NEXUS, type Piece } from '../../core';

/** The player's hero attacks a computer hero standing on the Nexus; returns the spoken and captioned lines. */
async function fought(attackerWins: boolean): Promise<string[]> {
  const { scene, emit, press, release } = make();
  scene.fightRunner = () => Promise.resolve({ attackerWins, attackerHp: attackerWins ? 1 : 0, defenderHp: attackerWins ? 0 : 1 });
  scene.create(newBoardRun(1));
  scene.update(0);
  const model = (scene as unknown as { model: BoardFrameModel }).model;
  const mine = model.run.state.pieces.find((p) => p.side === 0) as Piece;
  const theirs = model.run.state.pieces.find((p) => p.side === 1) as Piece;
  Object.assign(mine, { x: NEXUS - 1, y: NEXUS });
  Object.assign(theirs, { x: NEXUS, y: NEXUS });
  model.cursor = { ...model.cursor, x: mine.x, y: mine.y };
  press('Enter');
  scene.update(16);
  release('Enter');
  press('ArrowRight');
  scene.update(32);
  press('Enter');
  scene.update(48);
  await Promise.resolve();
  await Promise.resolve();
  return emit.mock.calls.filter((c) => c[0] === 'board-line').map((c) => String(c[1]));
}

describe('Board: the Nexus hold after a fight', () => {
  it('says the hold when the winning attacker takes the Nexus', async () => {
    expect((await fought(true)).at(-1)).toMatch(/health left\. Nexus held for 1 turn of 3\.$/);
  });

  it('says nothing of a hold when the attacker loses', async () => {
    expect((await fought(false)).at(-1)).toMatch(/health left\.$/);
  });
});
