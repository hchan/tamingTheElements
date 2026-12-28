import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import type { Board } from './Board';
import { contestFor, make } from './board-scene-testkit';
import { BOARD_KEY, fightFor, loadBoardRun, newBoardRun, type BoardRun, type FightRequest } from '../app/board-run';
import { AI_BEAT_MS } from '../app/board-ai-turn';
import { boardHoldsEscape } from '../app/board-keys';
import type { BoardFrameModel } from '../app/board-frame';
import { BOARD_ROSTER, MAX_ROUNDS, legalMoves, type BoardSide, type Move, type Piece } from '../../core';

function pad(...down: number[]): void {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
  vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, axes: [0, 0], buttons }] });
}

const scenes: Board[] = [];
beforeEach(() => { localStorage.clear(); pad(); });
afterEach(() => {
  for (const s of scenes.splice(0)) s.shutdown();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

function start(run: BoardRun = newBoardRun(1)) {
  const m = make();
  m.scene.create(run);
  scenes.push(m.scene);
  const model = (): BoardFrameModel => (m.scene as unknown as { model: BoardFrameModel }).model;
  const lines = (): string[] => m.emit.mock.calls.filter((c) => c[0] === 'board-line').map((c) => String(c[1]));
  /** The texts drawn with content: the result card and the end card. */
  const drawn = (): string[] => m.addText.mock.calls.map((c) => String((c as unknown[])[2])).filter((t) => t !== '');
  const cardUp = (): boolean => (m.scene as unknown as { cardText: unknown }).cardText !== undefined;
  const aim = (move: Move): void => { model().cursor = { x: move.x, y: move.y, selected: move.pieceId, targets: [move] }; };
  const leave = vi.fn();
  (m.scene as unknown as { leave: () => void }).leave = leave;
  return { ...m, run, model, lines, drawn, cardUp, aim, leave };
}

const piece = (id: number, hero: number, side: BoardSide, x: number, y: number, hp?: number): Piece => {
  const h = BOARD_ROSTER[hero];
  if (h === undefined) throw new Error('roster');
  return { id, hero: h, side, x, y, hp: hp ?? h.maxHealth };
};

function setPieces(run: BoardRun, ...pieces: Piece[]): void {
  run.state.pieces.splice(0, run.state.pieces.length, ...pieces);
}

/** Fiara against Lavax side by side: whoever loses the fight leaves a team empty. */
function duel(): BoardRun {
  const run = newBoardRun(5);
  setPieces(run, piece(1, 0, 0, 0, 0), piece(2, 1, 1, 1, 0));
  return run;
}

const stepOf = (run: BoardRun): Move => legalMoves(run.state).find((m) => m.targetId === -1) as Move;

/** Gives up with the two presses, then draws the frame that follows. */
function concede(b: ReturnType<typeof start>, at = 0): void {
  b.press('Backspace');
  b.scene.update(at);
  b.release('Backspace');
  b.press('Backspace');
  b.scene.update(at + 16);
  b.release('Backspace');
  b.scene.update(at + 32);
}

describe('Board saves as it goes', () => {
  it('saves after the player and after the computer have moved', () => {
    const b = start();
    b.aim(stepOf(b.run));
    b.press('Enter');
    b.scene.update(0);
    expect(loadBoardRun(localStorage)?.state.turn).toBe(1);
    b.scene.update(16);
    b.scene.update(16 + AI_BEAT_MS);
    expect(loadBoardRun(localStorage)?.state).toMatchObject({ turn: 0, round: 2 });
  });

  it('saves before a fight, so a reload returns to the contest with the same mover and fight seed', () => {
    const b = start();
    const runner = vi.fn<(f: FightRequest) => Promise<never>>(() => new Promise<never>(() => undefined));
    b.scene.fightRunner = runner;
    const { targets } = contestFor(b.run);
    const move = targets[0] as Move;
    b.aim(move);
    b.press('Enter');
    b.scene.update(0);
    const saved = loadBoardRun(localStorage) as BoardRun;
    expect(saved.state).toMatchObject({ turn: 0, round: 1 });
    expect(saved.fights).toBe(0);
    expect(saved.state.pieces).toHaveLength(16);
    expect(fightFor(saved, move)?.matchSeed).toBe(runner.mock.calls[0]?.[0].matchSeed);
  });

  it('forgets the save when the player gives up', () => {
    const b = start();
    b.aim(stepOf(b.run));
    b.press('Enter');
    b.scene.update(0);
    b.release('Enter');
    b.scene.update(16);
    b.scene.update(16 + AI_BEAT_MS);
    expect(localStorage.getItem(BOARD_KEY)).not.toBeNull();
    concede(b, 5000);
    expect(b.run.state.endedBy).toBe('concede');
    expect(localStorage.getItem(BOARD_KEY)).toBeNull();
  });

  it('forgets the save when a fight ends the game', async () => {
    const b = start(duel());
    b.scene.fightRunner = () => Promise.resolve({ attackerWins: true, attackerHp: 1, defenderHp: 0 });
    b.aim(legalMoves(b.run.state).find((m) => m.targetId === 2) as Move);
    b.press('Enter');
    b.scene.update(0);
    await flush();
    expect(b.run.state.endedBy).toBe('wipe');
    expect(localStorage.getItem(BOARD_KEY)).toBeNull();
  });

  it('plays on when storage refuses', () => {
    const refuse = (): never => { throw new Error('blocked'); };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse, removeItem: refuse, clear: refuse });
    const b = start();
    b.aim(stepOf(b.run));
    b.press('Enter');
    b.scene.update(0);
    expect(b.run.state.turn).toBe(1);
    b.scene.update(16);
    b.scene.update(16 + AI_BEAT_MS);
    concede(b, 5000);
    expect(b.run.state.endedBy).toBe('concede');
  });
});

describe('Board resumed game', () => {
  it('says so on the first frame', () => {
    const run = Object.assign(newBoardRun(1), { resumed: true });
    run.state.round = 4;
    const b = start(run);
    b.scene.update(0);
    b.scene.update(16);
    expect(b.lines()).toEqual(['Game resumed, round 4. Your turn.']);
  });

  it('on the computer turn says so and lets it play', () => {
    const run = Object.assign(newBoardRun(1), { resumed: true });
    run.state.turn = 1;
    const b = start(run);
    b.scene.update(0);
    expect(b.lines()).toEqual(["Game resumed, round 1. The computer's turn."]);
    b.scene.update(AI_BEAT_MS);
    expect(run.state.turn).toBe(0);
  });

  it('a new game says whose turn it is, once, and saves nothing yet', () => {
    const b = start();
    b.scene.update(0);
    b.scene.update(16);
    expect(b.lines()).toEqual(['New game. Your turn.']);
    expect(localStorage.getItem(BOARD_KEY)).toBeNull();
  });
});

/** A contest on a full board resolved with the attacker winning; the card is up from t=100. */
async function fought() {
  const b = start();
  b.scene.fightRunner = () => Promise.resolve({ attackerWins: true, attackerHp: 20, defenderHp: 0 });
  const { piece: mine, targets } = contestFor(b.run);
  const move = targets[0] as Move;
  const loser = b.run.state.pieces.find((p) => p.id === move.targetId) as Piece;
  b.aim(move);
  b.press('Enter');
  b.scene.update(0);
  await flush();
  b.release('Enter');
  b.scene.update(100);
  const name = (p: Piece): string => p.hero.id.charAt(0).toUpperCase() + p.hero.id.slice(1);
  return { ...b, winner: name(mine), loser: name(loser), hp: b.run.state.pieces.find((p) => p.id === mine.id)?.hp ?? 0 };
}

describe('Board says who won a fight', () => {
  it('the caption names the winner, the loser and the health left', async () => {
    const b = await fought();
    expect(b.lines().at(-1)).toBe(`${b.winner} beats ${b.loser}, ${String(b.hp)} health left.`);
  });

  it('the card names who is out and repeats no sentence', async () => {
    const b = await fought();
    const card = b.drawn().at(-1) ?? '';
    expect(card).toContain(`${b.winner} wins on `);
    expect(card).toContain(`${b.loser} is out. ${b.winner} has ${String(b.hp)} health left`);
    expect(card).not.toContain('attacks');
    const rows = card.split('\n');
    expect(new Set(rows).size).toBe(rows.length);
  });

  it('the card stays about 8 seconds', async () => {
    const b = await fought();
    b.scene.update(8000);
    expect(b.cardUp()).toBe(true);
    b.scene.update(8200);
    expect(b.cardUp()).toBe(false);
  });
});

const GAVE_UP = 'Game over. The computer wins. You gave up. Enter or A for a new game, Escape or B for the menu.';

describe('Board end card', () => {
  it('says who won and why, with both choices and their keys, spoken at once', () => {
    const b = start();
    concede(b);
    expect(b.cardUp()).toBe(true);
    expect(b.drawn().at(-1)).toBe('The computer wins\nYou gave up.\nEnter or A: new game\nEscape or B: menu');
    expect(b.emit).toHaveBeenLastCalledWith('board-line', GAVE_UP, true);
    expect(b.lines().join(' ')).not.toMatch(/Player (one|two)/);
  });

  it('draws the panel to the height of its text, centred, with the same space above and below', () => {
    const b = start();
    concede(b);
    const panel = b.extra[0]?.fillRect.mock.lastCall as [number, number, number, number];
    const k = Math.min(800 / 1280, 600 / 720);
    expect(panel[3]).toBe(Math.ceil(b.cardText.height + 32 * k));
    expect(Math.abs(panel[1] + panel[3] / 2 - 300)).toBeLessThanOrEqual(1);
  });

  it('does not close by itself and ignores other keys', () => {
    const b = start();
    concede(b);
    b.scene.update(1_000_000);
    for (const [i, key] of ['ArrowLeft', 'KeyR', 'Backspace', 'KeyQ'].entries()) {
      b.press(key);
      b.scene.update(1_000_100 + i);
      b.release(key);
    }
    expect(b.cardUp()).toBe(true);
    expect(b.leave).not.toHaveBeenCalled();
    expect(b.model().run.state.endedBy).toBe('concede');
  });

  it('the press that ended the game chooses nothing', () => {
    const run = newBoardRun(1);
    setPieces(run, piece(1, 0, 0, 3, 4), piece(2, 1, 1, 8, 8));
    run.state.hold = [2, 0];
    const b = start(run);
    b.aim(legalMoves(run.state).find((m) => m.x === 4 && m.y === 4) as Move);
    b.press('Enter');
    b.scene.update(0);
    expect(run.state.endedBy).toBe('nexus');
    b.press('Enter', true);
    b.scene.update(1000);
    b.scene.update(2000);
    expect(b.model().run).toBe(run);
    expect(b.cardUp()).toBe(true);
    expect(b.drawn().at(-1)).toContain('You win\nYou held the Nexus for 3 turns.');
  });

  it('a press in the first moments is ignored', () => {
    const b = start();
    concede(b);
    b.press('Enter');
    b.scene.update(100);
    expect(b.model().run).toBe(b.run);
  });

  it('Enter starts a new game on a new seed', () => {
    const b = start();
    concede(b);
    b.press('Enter');
    b.scene.update(1000);
    const next = b.model().run;
    expect(next.seed).not.toBe(b.run.seed);
    expect(next.state).toMatchObject({ endedBy: null, round: 1, turn: 0 });
    expect(next.state.pieces).toHaveLength(16);
    expect(b.cardUp()).toBe(false);
    expect(b.lines().at(-1)).toBe('New game. Your turn.');
    expect(b.model().cursor.selected).toBe(-1);
  });

  it('a new game keeps the computer level', () => {
    const b = start(newBoardRun(1, 'hard'));
    concede(b);
    b.press('Enter');
    b.scene.update(1000);
    expect(b.model().run).not.toBe(b.run);
    expect(b.model().run.level).toBe('hard');
  });

  it('a fight is asked for at the computer level of the game', () => {
    const b = start(newBoardRun(1, 'hard'));
    const asked: (string | undefined)[] = [];
    b.scene.fightRunner = (req) => {
      asked.push(req.level);
      return new Promise(() => undefined);
    };
    b.aim(contestFor(b.run).targets[0] as Move);
    b.press('Enter');
    b.scene.update(0);
    b.scene.update(10_000);
    expect(asked).toEqual(['hard']);
  });

  it('a new game saves its own moves', () => {
    const b = start();
    concede(b);
    b.press('Enter');
    b.scene.update(1000);
    b.release('Enter');
    b.aim(stepOf(b.model().run));
    b.press('Enter');
    b.scene.update(1100);
    expect(loadBoardRun(localStorage)?.seed).toBe(b.model().run.seed);
  });

  it('the pad: A starts a new game', () => {
    const b = start();
    concede(b);
    pad(0);
    b.scene.update(1000);
    expect(b.model().run).not.toBe(b.run);
  });

  it('the pad: B goes to the menu', () => {
    const b = start();
    concede(b);
    pad(1);
    b.scene.update(1000);
    expect(b.leave).toHaveBeenCalledTimes(1);
  });

  it('Escape stays with the Board and goes to the menu', () => {
    const b = start();
    concede(b);
    expect(boardHoldsEscape()).toBe(true);
    b.press('Escape');
    b.scene.update(1000);
    expect(b.leave).toHaveBeenCalledTimes(1);
  });

  it('a wipe shows the fight card first, then the end card, and the closing press chooses nothing', async () => {
    const b = start(duel());
    b.scene.fightRunner = () => Promise.resolve({ attackerWins: true, attackerHp: 1, defenderHp: 0 });
    b.aim(legalMoves(b.run.state).find((m) => m.targetId === 2) as Move);
    b.press('Enter');
    b.scene.update(0);
    await flush();
    b.release('Enter');
    b.scene.update(100);
    expect(b.drawn().at(-1)).toContain('Fiara wins on ');
    b.press('Space');
    b.scene.update(1000);
    expect(b.drawn().at(-1)).toContain('You win\nThe computer has no heroes left.');
    b.scene.update(1016);
    b.scene.update(3000);
    expect(b.model().run).toBe(b.run);
    expect(b.cardUp()).toBe(true);
  });

  /** The computer to play the last turn of the last round. */
  function lastTurn(run: BoardRun): BoardRun {
    run.state.round = MAX_ROUNDS;
    run.state.turn = 1;
    return run;
  }

  it.each([
    [20, 10, 'You win\nRound limit: your team has more health in total, 160 to 80.'],
    [10, 20, "The computer wins\nRound limit: the computer's team has more health in total, 160 to 80."],
    [10, 10, 'Draw\nRound limit: both teams have 80 health in total.'],
  ])('the round cap (%i against %i each) ends on the end card', (mine, theirs, words) => {
    const run = lastTurn(newBoardRun(1));
    for (const p of run.state.pieces) p.hp = p.side === 0 ? mine : theirs;
    const b = start(run);
    b.scene.update(0);
    b.scene.update(AI_BEAT_MS);
    b.scene.update(AI_BEAT_MS + 16);
    expect(run.state.endedBy).toBe('cap');
    expect(b.drawn().at(-1)).toContain(words);
    expect(localStorage.getItem(BOARD_KEY)).toBeNull();
  });

  it('a fight on the cap shows its winner, then that the totals are level', async () => {
    const run = lastTurn(newBoardRun(1));
    setPieces(run, piece(1, 0, 0, 0, 0, 1), piece(2, 1, 0, 8, 0, 100), piece(3, 2, 1, 1, 0, 100), piece(4, 3, 1, 8, 8, 65));
    const b = start(run);
    b.scene.fightRunner = () => Promise.resolve({ attackerWins: true, attackerHp: 1, defenderHp: 0 });
    b.scene.update(0);
    b.scene.update(AI_BEAT_MS);
    await flush();
    b.scene.update(1000);
    expect(run.state).toMatchObject({ endedBy: 'cap', winner: -1 });
    expect(b.drawn().at(-1)).toContain('Sindarosa wins on ');
    b.press('Space');
    b.scene.update(2000);
    expect(b.drawn().at(-1)).toContain('Draw\nRound limit: both teams have 100 health in total.');
  });
});
