/** Random keys, pad, fights, blurs and leaving on the Board: it must never lose a turn or end up stuck. */
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import type { BoardFightResult } from './board-fight-runner';
import type { BoardFrameModel } from '../app/board-frame';
import { BOARD_KEY, serializeBoardRun } from '../app/board-run';
import { openBoardRun } from '../app/board-save';
import { boardHoldsEscape } from '../app/board-keys';
import { ARCADE_AI_LEVELS } from '../app/arcade-pick';
import { BOARD_ROSTER, legalMoves, seedSfc32 } from '@core/index';

afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

const KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Enter', 'NumpadEnter', 'Space', 'Escape', 'KeyR', 'Backspace', 'KeyQ', 'Tab'];

async function game(seed: number) {
  const rng = seedSfc32(seed, 'board-random');
  const pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
  const level = ARCADE_AI_LEVELS[seed % ARCADE_AI_LEVELS.length];
  const log: string[] = [];
  let now = 0;
  let fight: { win: (r: BoardFightResult) => void; fail: (e: Error) => void } | undefined;
  let left = 0;
  let board = make();
  const hook = (from: { mock: { calls: unknown[][] } }, name: string): (() => void) => from.mock.calls.find((c) => c[0] === name)?.[1] as () => void;
  const open = (fresh: boolean): void => {
    board = make();
    fight = undefined;
    board.scene.fightRunner = () => new Promise<BoardFightResult>((win, fail) => { fight = { win, fail }; hook(board.events.on, 'sleep')(); });
    board.scene.leave = () => { left++; };
    const run = openBoardRun(seed, fresh);
    board.scene.create(run.resumed === true ? run : { ...run, ...(level && { level }) });
  };
  open(true);
  const model = (): BoardFrameModel => (board.scene as unknown as { model: BoardFrameModel }).model;
  const state = () => model().run.state;
  const busy = (): boolean => (board.scene as unknown as { fighting: boolean }).fighting;
  const card = (): boolean => (board.scene as unknown as { cardText: unknown }).cardText !== undefined;
  const frame = (ms = 16): void => { now += ms; board.scene.update(now); };
  const tap = (code: string): void => { board.press(code); frame(); board.release(code); frame(); };
  const finish = async (how: number): Promise<void> => {
    const f = fight;
    if (f === undefined) return;
    fight = undefined;
    hook(board.events.on, 'wake')();
    if (how === 0) f.fail(new Error('fight failed'));
    else f.win({ attackerWins: how % 2 === 0, attackerHp: how % 2 === 0 ? 30 : 0, defenderHp: how % 2 === 0 ? 0 : 30, ...(how === 3 && { gaveUp: true }) });
    await new Promise((r) => { queueMicrotask(() => { queueMicrotask(() => { r(undefined); }); }); });
  };
  /** Walks the cursor to a square with the arrow keys. */
  const walk = (x: number, y: number): void => {
    for (let i = 0; i < 20 && (model().cursor.x !== x || model().cursor.y !== y); i++) {
      const dx = Math.sign(x - model().cursor.x);
      tap(dx !== 0 ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : y > model().cursor.y ? 'ArrowDown' : 'ArrowUp');
    }
  };
  /** A player who now does the right thing gets the game on: the sign that the Board is not stuck. */
  const carryOn = async (): Promise<void> => {
    const where = `seed ${String(seed)}: ${log.slice(-20).join(' ')}`;
    for (const code of KEYS) board.release(code);
    for (const b of pad.buttons) b.pressed = false;
    pad.axes = [0, 0];
    frame();
    frame();
    await finish(1);
    for (let i = 0; i < 3 && card() && state().endedBy === null; i++) frame(5000);
    frame();
    const before = serializeBoardRun(model().run);
    const changed = (): boolean => fight !== undefined || serializeBoardRun(model().run) !== before;
    if (state().endedBy !== null) {
      for (let i = 0; i < 6 && state().endedBy !== null; i++) { frame(5000); tap('Enter'); }
    } else if (state().turn === 1) {
      for (let i = 0; i < 6 && !changed(); i++) { frame(700); if (i > 2) tap('Enter'); }
    } else {
      // Escape drops whatever is chosen or asked.
      if (boardHoldsEscape()) tap('Escape');
      const move = rng.pick(legalMoves(state()));
      const piece = state().pieces.find((p) => p.id === move.pieceId) as { x: number; y: number };
      walk(piece.x, piece.y);
      tap('Enter');
      walk(move.x, move.y);
      tap('Enter');
    }
    expect(changed(), `stuck, ${where}`).toBe(true);
  };
  const check = (): void => {
    const where = `seed ${String(seed)}: ${log.slice(-20).join(' ')}`;
    const s = state();
    expect(new Set(s.pieces.map((p) => `${String(p.x)},${String(p.y)}`)).size, where).toBe(s.pieces.length);
    for (const p of s.pieces) expect(p.hp > 0 && p.hp <= (BOARD_ROSTER.find((h) => h.id === p.hero.id)?.maxHealth ?? 0), where).toBe(true);
    const saved = localStorage.getItem(BOARD_KEY);
    if (s.endedBy !== null) expect(saved, where).toBeNull();
    else if (saved !== null) expect(saved, where).toBe(serializeBoardRun(model().run));
    expect(board.listeners(), where).toBe(2);
  };

  let turns = 0;
  let ended = 0;
  let lastTurn = '';
  for (let i = 0; i < 700; i++) {
    const roll = rng.int(100);
    if (roll < 30) { const k = rng.pick(KEYS); log.push(k); if (k !== 'Backspace' || rng.int(3) === 0) board.press(k, rng.int(8) === 0, null, rng.int(15) === 0 ? { ctrlKey: true } : {}); }
    else if (roll < 50) board.release(rng.pick(KEYS));
    else if (roll < 56) { const n = rng.pick([0, 1, 3, 8, 9, 12, 13, 14, 15]); log.push(`pad${String(n)}`); if (n !== 8 || rng.int(3) === 0) (pad.buttons[n] as { pressed: boolean }).pressed = rng.int(2) === 0; }
    else if (roll < 58) pad.axes = [rng.int(3) - 1, rng.int(3) - 1];
    else if (roll < 60) { log.push('blur'); hook((board.scene as unknown as { game: { events: { on: { mock: { calls: unknown[][] } } } } }).game.events.on, 'blur')(); }
    else if (roll < 66) { const how = rng.int(4); if (fight) log.push(`fight${String(how)}`); await finish(how); }
    else if (roll < 67 && rng.int(3) === 0) { log.push('reopen'); board.scene.shutdown(); expect(board.listeners()).toBe(0); expect(boardHoldsEscape()).toBe(false); open(false); }
    else if (roll < 80) { log.push('carryOn'); await carryOn(); }
    else frame(rng.pick([16, 250, 700, 1500, 5000]));
    frame();
    check();
    const turn = `${String(model().run.seed)}:${String(state().round)}.${String(state().turn)}`;
    if (turn !== lastTurn) turns++;
    if (state().endedBy !== null && !busy()) ended++;
    lastTurn = turn;
  }
  board.scene.shutdown();
  return { turns, ended, left };
}

describe('the Board under random play', () => {
  it.each([1, 2, 3, 4])('seed %i never loses the save or gets stuck', async (seed) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = await game(seed);
    // The run really played: many turns, and at least one finished game with its end card.
    expect(r.turns).toBeGreaterThan(20);
    expect(r.ended).toBeGreaterThan(0);
  });
});
