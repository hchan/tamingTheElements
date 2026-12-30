// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import type { ArenaLaunch } from './launch';
import { BOARD_KEY, loadBoardRun, newBoardRun, type BoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';
import { browserTourStorage } from '../app/tour-store';
import { NEXUS, type Piece } from '../../core';

afterEach(() => { window.localStorage.removeItem(BOARD_KEY); });

/** The player's hero attacks through the real Arena launch; the fight reaches its knockout and the page is left before the result. */
async function leftAtKnockout(winner: number): Promise<{ saved: BoardRun | undefined; mine: Piece; theirs: Piece }> {
  const { scene, press, release, defaultRunner } = make();
  let launch: ArenaLaunch | undefined;
  scene.fightRunner = defaultRunner;
  Object.assign(scene, {
    scene: { sleep: () => undefined, launch: (_key: string, data: ArenaLaunch) => { launch = data; } },
    time: { delayedCall: (_ms: number, done: () => void) => { done(); } },
  });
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
  await vi.waitFor(() => { expect(launch).toBeDefined(); });
  launch?.onDecided?.({ winner } as Parameters<NonNullable<ArenaLaunch['onDecided']>>[0]);
  scene.shutdown(); // Back, reload or tab close during the K.O. banner: the result never arrives
  return { saved: loadBoardRun(browserTourStorage()), mine, theirs };
}

describe('Board: a page left between the knockout and the result', () => {
  it.each([
    ['lost attack', 1],
    ['drawn attack', -1],
  ])('keeps a %s, so the contest is not fought again', async (_, winner) => {
    const { saved, mine, theirs } = await leftAtKnockout(winner);
    expect(saved?.fights).toBe(1);
    expect(saved?.state.turn).toBe(1);
    expect(saved?.state.pieces.map((p) => p.id)).not.toContain(mine.id);
    expect(saved?.state.pieces.map((p) => p.id)).toContain(theirs.id);
  });

  it('keeps a won attack', async () => {
    const { saved, mine, theirs } = await leftAtKnockout(0);
    expect(saved?.fights).toBe(1);
    expect(saved?.state.pieces.map((p) => p.id)).toContain(mine.id);
    expect(saved?.state.pieces.map((p) => p.id)).not.toContain(theirs.id);
  });
});
