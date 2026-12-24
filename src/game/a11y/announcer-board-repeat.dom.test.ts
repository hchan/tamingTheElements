import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

const speak = vi.fn<(text: string, assertive: boolean) => void>();
vi.mock('./announcer', async (orig) => ({
  ...(await orig<typeof import('./announcer')>()),
  createLiveRegion: () => ({ speak, destroy: vi.fn() }),
}));

import { make } from '../scenes/board-scene-testkit';
import { AI_BEAT_MS, aiBoardMove } from '../app/board-ai-turn';
import type { BoardFrameModel } from '../app/board-frame';
import { newBoardRun, playMove } from '../app/board-run';
import { bandOf, legalMoves, type Move } from '../../core';
import { Announcer } from './announcer';
import { boardLine } from '../app/board-lines';

/** The real path of a Board move line: key press, Board.update, the 'board-line' event, Board's handler, the Announcer. */
describe('Board move lines that repeat', () => {
  it('speaks both when one hero moves twice to the same kind of square within 6 s', () => {
    let now = 0;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    const { scene, press, release } = make();
    const handlers = new Map<string, (...a: unknown[]) => void>();
    const emitted: unknown[] = [];
    Object.assign(scene, {
      events: {
        once: vi.fn(),
        off: vi.fn(),
        on: (ev: string, fn: (...a: unknown[]) => void) => { handlers.set(ev, fn); },
        emit: (ev: string, ...a: unknown[]) => {
          if (ev === 'board-line') emitted.push(a[0]);
          handlers.get(ev)?.(...a);
        },
      },
    });
    const run = newBoardRun(1);
    /** The same piece's next quiet move to the same kind of square, after the computer's reply. */
    const sameAgain = (state: typeof run.state, move: Move): Move | undefined =>
      legalMoves(state).find((m) => m.pieceId === move.pieceId && m.targetId === -1 && bandOf(m.x, m.y) === bandOf(move.x, move.y));
    const first = legalMoves(run.state).filter((m) => m.targetId === -1).find((m) => {
      const trial = structuredClone(run);
      playMove(trial, m);
      playMove(trial, aiBoardMove(trial) as Move);
      return sameAgain(trial.state, m) !== undefined;
    }) as Move;
    scene.create(run);
    const at = (ms: number): void => {
      now = ms;
      scene.update(ms);
    };
    const play = (ms: number, move: Move): void => {
      (scene as unknown as { model: BoardFrameModel }).model.cursor = { x: move.x, y: move.y, selected: move.pieceId, targets: [move] };
      press('Enter');
      at(ms);
      release('Enter');
    };
    const spoken = (): string[] => speak.mock.calls.map((c) => c[0]);

    play(0, first);
    const line = spoken()[0] as string;
    expect(line).toMatch(/ moves to .+\.$/);
    // The computer answers after its beat.
    at(100);
    at(100 + AI_BEAT_MS);
    at(1600);
    expect(run.state.turn).toBe(0);
    play(3200, sameAgain(run.state, first) as Move);

    at(5000); // past the announcer's gap, so nothing is still waiting in the queue
    expect(emitted.filter((l) => l === line)).toHaveLength(2);
    expect(spoken().filter((l) => l === line)).toHaveLength(2);
    scene.shutdown();
    clock.mockRestore();
  });

  it('still drops a repeated cursor or hint line', () => {
    const said: string[] = [];
    let now = 0;
    const announcer = new Announcer((text) => void said.push(text), () => now);
    const lines = [
      boardLine({ kind: 'cursor', band: 'fire' }),
      boardLine({ kind: 'reach', hero: 'fiara', squares: 3, contests: 0 }),
      boardLine({ kind: 'selected', hero: 'fiara', targets: 3 }),
    ];
    for (const at of [0, 2000]) {
      for (const [i, line] of lines.entries()) {
        now = at + i * 1600;
        announcer.say({ key: line, text: line, important: false });
      }
    }
    expect(said).toEqual(lines);
  });
});
