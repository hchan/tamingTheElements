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
import { BOARD_ROSTER, bandOf, legalMoves, type BoardBand, type Move } from '../../core';
import { Announcer, isBoardCursorLine } from './announcer';
import { boardLine, type BoardLineEvent } from '../app/board-lines';

/** The scene opens this long before the first move, so its "New game" line is over and out of the way. */
const BEFORE = -10_000;

/** The real path of a Board move line: key press, Board.update, the 'board-line' event, Board's handler, the Announcer. */
describe('Board move lines that repeat', () => {
  it('speaks both when one hero moves twice to the same kind of square within 6 s', () => {
    let now = BEFORE;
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
    scene.update(BEFORE);
    speak.mockClear();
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

/** A running Board scene whose 'board-line' events reach its own handler, on a clock the test sets. */
function spokenBoard() {
  let now = BEFORE;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  speak.mockClear();
  const board = make();
  const handlers = new Map<string, (...a: unknown[]) => void>();
  Object.assign(board.scene, {
    events: {
      once: vi.fn(),
      off: vi.fn(),
      on: (ev: string, fn: (...a: unknown[]) => void) => { handlers.set(ev, fn); },
      emit: (ev: string, ...a: unknown[]) => { handlers.get(ev)?.(...a); },
    },
  });
  board.scene.create(newBoardRun(1));
  board.scene.update(BEFORE);
  speak.mockClear();
  const model = (board.scene as unknown as { model: BoardFrameModel }).model;
  return {
    ...board,
    model,
    /** One frame at `ms` with these keys newly pressed. */
    frame: (ms: number, ...codes: string[]): void => {
      now = ms;
      for (const code of codes) board.press(code);
      board.scene.update(ms);
      for (const code of codes) board.release(code);
    },
    spoken: (): string[] => speak.mock.calls.map((c) => c[0]),
    done: (): void => {
      board.scene.shutdown();
      clock.mockRestore();
    },
  };
}

/** Screen-reader lines through the real path: key press, Board.update, 'board-line', Board's handler, the Announcer. */
describe('Board cursor lines from real moves', () => {
  it('reads each of two empty squares of one element, though they read the same', () => {
    const b = spokenBoard();
    b.model.cursor = { x: 3, y: 3, selected: -1, targets: [] };
    b.frame(0, 'ArrowRight');
    b.frame(100);
    b.frame(2000, 'ArrowLeft');
    b.frame(2100);
    b.frame(4000, 'ArrowRight');
    const [first, second, third] = b.spoken();
    expect(first).toMatch(/square, empty\.$/);
    expect(b.spoken()).toEqual([first, second, third]);
    expect(new Set(b.spoken()).size).toBeLessThan(3);
    b.done();
  });

  it('stays silent when the cursor is stopped by the edge', () => {
    const b = spokenBoard();
    b.model.cursor = { x: 0, y: 0, selected: -1, targets: [] };
    b.frame(0, 'ArrowLeft');
    b.frame(100);
    b.frame(2000, 'ArrowLeft');
    b.frame(4000);
    expect(b.spoken()).toHaveLength(1);
    b.done();
  });

  it('keeps a reach line from the same frame as a cursor line, and only the newest square behind it', () => {
    const b = spokenBoard();
    const piece = b.model.run.state.pieces.find((p) => p.side === 0 && p.x > 0);
    b.model.cursor = { x: (piece?.x ?? 1) - 1, y: piece?.y ?? 0, selected: -1, targets: [] };
    b.frame(0, 'ArrowUp'); // starts the announcer's gap
    b.frame(100);
    b.model.cursor = { x: (piece?.x ?? 1) - 1, y: piece?.y ?? 0, selected: -1, targets: [] };
    b.frame(200, 'KeyR', 'ArrowRight'); // the reach of the piece stepped onto
    b.frame(300);
    b.frame(400, 'ArrowRight');
    b.frame(1600);
    b.frame(3200);
    b.frame(4800);
    const after = b.spoken().slice(1);
    expect(after).toHaveLength(2);
    expect(after[0]).toMatch(/can reach/i);
    expect(after[0]).not.toMatch(/square,|health\./);
    expect(isBoardCursorLine(after[1] ?? '')).toBe(true);
    b.done();
  });
});

/** Cursor lines come from `boardLine`, so the announcer's matcher cannot drift from the real wording. */
describe('Board cursor lines waiting to be read', () => {
  const empty = (band: BoardBand): string => boardLine({ kind: 'cursor', band });
  const held = (band: BoardBand, hero: string, health: number): string => boardLine({ kind: 'cursor', band, hero, health });
  const A = empty('fire');
  const B = empty('water');
  const move = boardLine({ kind: 'step', hero: 'pax', band: 'water' });
  const nexus = boardLine({ kind: 'nexus-hold', turns: 1 });
  const point = boardLine({ kind: 'power-point', element: 'earth', hero: 'pax' });
  const attack = boardLine({ kind: 'contest', attacker: 'pax', defender: 'fiara', band: 'air' });

  function rig() {
    let now = 0;
    const said: string[] = [];
    const announcer = new Announcer((text) => void said.push(text), () => now);
    return {
      announcer,
      said,
      /** As Board's handler does: the line is its own key. */
      say: (ms: number, text: string, important = false): void => {
        now = ms;
        announcer.say({ key: text, text, important });
      },
      drain: (from: number): void => {
        for (let i = 0; i < 8; i++) {
          now = from + i * 1500;
          announcer.flush();
        }
      },
    };
  }

  it('matches every cursor line and no other kind of line', () => {
    const bands: readonly BoardBand[] = ['fire', 'water', 'air', 'earth', 'void'];
    const others: BoardLineEvent[] = [{ kind: 'pass' }, { kind: 'tie' }, { kind: 'nexus-hold', turns: 2 }, { kind: 'concede', side: 0 }, { kind: 'concede', side: 1 }];
    for (const winner of [0, 1] as const) {
      for (const endedBy of ['wipe', 'nexus', 'cap', 'concede'] as const) others.push({ kind: 'win', endedBy, winner });
    }
    for (const band of bands) {
      expect(isBoardCursorLine(empty(band)), band).toBe(true);
      for (const h of BOARD_ROSTER) {
        for (const health of [0, 7, h.maxHealth, 12.5]) expect(isBoardCursorLine(held(band, h.id, health)), h.id).toBe(true);
        others.push({ kind: 'step', hero: h.id, band }, { kind: 'contest', attacker: h.id, defender: 'pax', band });
      }
    }
    for (const h of BOARD_ROSTER) {
      others.push({ kind: 'selected', hero: h.id, targets: 3 });
      for (const [squares, contests] of [[0, 0], [1, 0], [6, 2]] as const) others.push({ kind: 'reach', hero: h.id, squares, contests });
      for (const element of ['fire', 'water', 'air', 'earth'] as const) others.push({ kind: 'power-point', element, hero: h.id });
    }
    for (const e of others) expect(isBoardCursorLine(boardLine(e)), JSON.stringify(e)).toBe(false);
  });

  it('keeps the opponent move while the cursor moves fast, then reads only the last square', () => {
    const { announcer, said, say, drain } = rig();
    say(0, A);
    say(100, move);
    const last = held('void', 'fiara', 80);
    for (const [i, line] of [B, empty('air'), empty('earth'), last].entries()) say(200 + i * 100, line);
    expect(announcer.queued).toEqual([move, last]);
    expect(announcer.pending).toBe(2);
    drain(1500);
    expect(said).toEqual([A, move, last]);
    expect(announcer.pending).toBe(0);
  });

  it('drops the waiting square when the cursor goes back to the one just read', () => {
    const { announcer, said, say, drain } = rig();
    say(0, A);
    say(100, B);
    say(200, A);
    expect(announcer.queued).toEqual([]);
    drain(1500);
    expect(said).toEqual([A]);
  });

  it('reads a square again within 6 s when a different square was read since', () => {
    const { said, say } = rig();
    say(0, A);
    say(1600, B);
    say(3200, A);
    expect(said).toEqual([A, B, A]);
  });

  it('keeps the cursor line outside the 3-line cap, pushing nothing out and never being pushed out', () => {
    const { announcer, say } = rig();
    say(0, A);
    for (const line of [move, nexus, point]) say(100, line);
    say(200, B);
    expect(announcer.queued).toEqual([move, nexus, point, B]);
    expect(announcer.pending).toBe(4);
    say(300, attack);
    expect(announcer.queued).toEqual([nexus, point, B, attack]);
  });

  it('matches the whole sentence only: joined, selected and reach lines are never replaced', () => {
    const { announcer, say } = rig();
    const joined = `${B} ${move}`;
    const reach = boardLine({ kind: 'reach', hero: 'fiara', squares: 3, contests: 0 });
    const selected = boardLine({ kind: 'selected', hero: 'fiara', targets: 3 });
    expect(isBoardCursorLine(joined)).toBe(false);
    say(0, A);
    for (const line of [joined, reach, selected]) say(100, line);
    say(200, empty('air'));
    expect(announcer.queued).toEqual([joined, reach, selected, empty('air')]);
  });

  it('folds the waiting square into an important line and counts it as read', () => {
    const { announcer, said, say, drain } = rig();
    say(0, A);
    say(100, B);
    say(200, attack, true);
    expect(said).toEqual([A, `${B} ${attack}`]);
    expect(announcer.queued).toEqual([]);
    expect(announcer.pending).toBe(0);
    // B was read last, so going back to B says nothing and going back to A reads it.
    say(2000, B);
    expect(announcer.pending).toBe(0);
    say(4000, A);
    drain(4000);
    expect(said).toEqual([A, `${B} ${attack}`, A]);
  });

  it('still queues arena lines as before: at most 3, the oldest dropped first', () => {
    const { announcer, say } = rig();
    for (const line of ['One.', 'Two.', 'Three.', 'Four.', 'Five.']) say(0, line);
    expect(announcer.queued).toEqual(['Three.', 'Four.', 'Five.']);
    expect(announcer.pending).toBe(3);
  });
});
