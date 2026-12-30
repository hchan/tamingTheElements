import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import { AI_BEAT_MS } from '../app/board-ai-turn';
import { newBoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';
import { NEXUS, type Piece } from '../../core';

const said = (emit: ReturnType<typeof make>['emit']): string[] => emit.mock.calls.filter((c) => c[0] === 'board-line').map((c) => String(c[1]));

describe('Board: the computer\'s side is named', () => {
  it('says whose Nexus hold it is after a move by another computer hero', () => {
    const { scene, emit } = make();
    scene.create(newBoardRun(1));
    scene.update(0);
    const model = (scene as unknown as { model: BoardFrameModel }).model;
    const holder = model.run.state.pieces.find((p) => p.side === 1) as Piece;
    Object.assign(holder, { x: NEXUS, y: NEXUS });
    model.run.state.turn = 1;
    model.run.state.hold = [0, 1];
    scene.update(16);
    scene.update(16 + AI_BEAT_MS);
    expect(said(emit).at(-1)).toMatch(/ moves to .*\. The computer has held the Nexus for 2 turns of 3\.$/);
  });

  it('says that the hero under the cursor is the computer\'s', () => {
    const { scene, emit, press } = make();
    scene.create(newBoardRun(1));
    scene.update(0);
    const model = (scene as unknown as { model: BoardFrameModel }).model;
    const theirs = model.run.state.pieces.find((p) => p.side === 1) as Piece;
    model.cursor = { ...model.cursor, x: theirs.x, y: theirs.y + 1 };
    press('ArrowUp');
    scene.update(16);
    const name = theirs.hero.id.charAt(0).toUpperCase() + theirs.hero.id.slice(1);
    expect(said(emit).at(-1)).toContain(`, computer's ${name}, ${String(theirs.hp)} health.`);
  });
});
