import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { contestFor, make } from './board-scene-testkit';
import { newBoardRun } from '../app/board-run';
import type { BoardFrameModel } from '../app/board-frame';
import type { DrawPoint } from '../app/board-draw';
import type { Piece } from '../../core';

/** A Text stand-in that remembers its words and whether it is still on screen. */
function textStub(words: string) {
  const t = { text: words, gone: false, height: 80 } as { text: string; gone: boolean; height: number } & Record<string, unknown>;
  for (const k of ['setOrigin', 'setDepth', 'setColor', 'setPosition', 'setVisible', 'setFontSize', 'setWordWrapWidth', 'setFixedSize', 'setAlpha']) t[k] = () => t;
  t['setText'] = (s: string) => { t.text = s; return t; };
  t['destroy'] = () => { t.gone = true; };
  return t;
}

describe('Board: the power point banner and the fight card', () => {
  it('takes the banner down when the card of a fight comes up', async () => {
    const { scene, press, addText } = make();
    const texts: ReturnType<typeof textStub>[] = [];
    addText.mockImplementation((...args: unknown[]) => {
      const t = textStub(typeof args[2] === 'string' ? args[2] : '');
      texts.push(t);
      return t as unknown as ReturnType<typeof addText>;
    });
    scene.fightRunner = () => Promise.resolve({ attackerWins: true, attackerHp: 1, defenderHp: 0 });
    scene.create(newBoardRun(1));
    scene.update(0);
    const { model, points } = scene as unknown as { model: BoardFrameModel; points: readonly DrawPoint[] };
    const mine = model.run.state.pieces.filter((p) => p.side === 0);
    points.forEach((q, i) => { Object.assign(mine[i] as Piece, { x: q.x, y: q.y }); });
    scene.update(16);
    const banner = texts.find((t) => t.text === 'You hold every power point');
    expect(banner?.gone).toBe(false);

    const { piece, targets } = contestFor(model.run);
    model.cursor = { x: targets[0]?.x ?? 0, y: targets[0]?.y ?? 0, selected: piece.id, targets };
    press('Enter');
    scene.update(32);
    await Promise.resolve();
    await Promise.resolve();
    expect(texts.some((t) => t.text.includes(' wins on ') && !t.gone)).toBe(true);
    expect(banner?.gone).toBe(true);
  });
});
