/**
 * Whole Board games through the scene and the real storage (idea board-stability-1228): scripted fight results, the Board left
 * and reopened at every step, and each step checked against the rules written out here (docs/design/archon-board.md).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor(public key: string) {} } },
}));

import { make } from './board-scene-testkit';
import type { BoardFightResult } from './board-fight-runner';
import type { BoardFrameModel } from '../app/board-frame';
import { BOARD_KEY, serializeBoardRun, type BoardRun, type FightRequest } from '../app/board-run';
import { BOARD_UNREADABLE, openBoardRun } from '../app/board-save';
import { onNotice, resetNotices } from '../platform/storage/notices';
import { BOARD_ROSTER, bandOf, chooseBoardMove, legalMoves, powerPointsFor, seedSfc32, type Move } from '@core/index';

/** [id, hero, side, health, x, y], as the save holds a piece. */
type Row = [number, string, 0 | 1, number, number, number];
interface Save {
  seed: number;
  fights: number;
  turn: 0 | 1;
  round: number;
  hold: [number, number];
  winner: 0 | 1 | -1;
  endedBy: string | null;
  pieces: Row[];
}

/** A rule limit: 40 rounds of one turn a side. */
const MAX_TURNS = 80;
/** Every way a square fight can report, and who the rules give the square to. */
const FIGHTS: readonly { name: string; result: BoardFightResult }[] = [
  { name: 'attacker wins', result: { attackerWins: true, attackerHp: 40, defenderHp: 0 } },
  { name: 'defender wins', result: { attackerWins: false, attackerHp: 0, defenderHp: 40 } },
  { name: 'both knocked out', result: { attackerWins: false, attackerHp: 0, defenderHp: 0 } },
  { name: 'draw on health', result: { attackerWins: true, attackerHp: 30, defenderHp: 10 } },
];

const hero = (id: string): (typeof BOARD_ROSTER)[number] => BOARD_ROSTER.find((h) => h.id === id) as (typeof BOARD_ROSTER)[number];
const save = (run: BoardRun): Save => JSON.parse(serializeBoardRun(run)) as Save;
const stored = (): Save | undefined => {
  const text = localStorage.getItem(BOARD_KEY);
  return text === null ? undefined : (JSON.parse(text) as Save);
};

/** The points the side holds: the squares under its pieces. */
function heldBy(s: Save, side: 0 | 1): { element: string; piece: Row }[] {
  return powerPointsFor(s.seed).flatMap((q) => {
    const piece = s.pieces.find((p) => p[2] === side && p[4] === q.x && p[5] === q.y);
    return piece ? [{ element: q.element, piece }] : [];
  });
}
const reachBonusOf = (s: Save): number => heldBy(s, s.turn).filter((h) => h.element === 'fire' || h.element === 'air').length;

/** The board after one move, from the rules alone. */
function afterMove(before: Save, m: Move, attackerWins: boolean): Save {
  const s = structuredClone(before);
  const a = s.pieces.find((p) => p[0] === m.pieceId) as Row;
  const d = s.pieces.find((p) => p[0] === m.targetId);
  if (d) {
    s.fights++;
    const [w, l] = attackerWins ? [a, d] : [d, a];
    w[3] = Math.max(1, w[3] - Math.floor(hero(l[1]).maxHealth / 2));
    s.pieces.splice(s.pieces.indexOf(l), 1);
  }
  if (!d || attackerWins) [a[4], a[5]] = [m.x, m.y];
  const mover = s.turn;
  for (const side of [0, 1] as const) {
    if (!s.pieces.some((p) => p[2] === side)) return { ...s, winner: side === 0 ? 1 : 0, endedBy: 'wipe' };
  }
  const nexus = s.pieces.find((p) => p[4] === 4 && p[5] === 4)?.[2];
  for (const side of [0, 1] as const) {
    s.hold[side] = nexus === side ? s.hold[side] + (side === mover ? 1 : 0) : 0;
    if (s.hold[side] >= 3) return { ...s, winner: side, endedBy: 'nexus' };
  }
  if (mover === 1) {
    if (s.round >= 40) {
      const [mine, theirs] = [0, 1].map((side) => s.pieces.filter((p) => p[2] === side).reduce((n, p) => n + p[3], 0)) as [number, number];
      return { ...s, winner: mine === theirs ? -1 : mine > theirs ? 0 : 1, endedBy: 'cap' };
    }
    s.round++;
  }
  s.turn = mover === 0 ? 1 : 0;
  const heal = (p: Row, by: number): void => { p[3] = Math.min(hero(p[1]).maxHealth, p[3] + by); };
  for (const p of s.pieces) {
    if (p[2] === s.turn && bandOf(p[4], p[5]) === hero(p[1]).element) heal(p, Math.ceil(hero(p[1]).maxHealth / 10));
  }
  for (const h of heldBy(s, s.turn)) {
    if (h.element === 'water' || h.element === 'earth') heal(h.piece, Math.floor(hero(h.piece[1]).maxHealth / 10));
  }
  return s;
}

interface Ask { req: FightRequest; side: 0 | 1; resolve: (r: BoardFightResult) => void }

/** One sitting at the Board: what `openBoard` does (the saved game, else a new one) on a scene that can be stepped and closed. */
function sit(seed: number) {
  const m = make();
  const asks: Ask[] = [];
  m.scene.fightRunner = (req, side) => new Promise((resolve) => { asks.push({ req, side, resolve }); });
  m.scene.create(openBoardRun(seed, false));
  const inner = m.scene as unknown as { model: BoardFrameModel; cardText?: unknown };
  let now = 0;
  /** The default step is past the computer's beat; a result card closes by itself on the second one. */
  const frame = async (ms = 5000): Promise<void> => {
    now += ms;
    m.scene.update(now);
    m.release('Enter');
    m.release('Backspace');
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  return {
    ...m,
    asks,
    frame,
    run: (): BoardRun => inner.model.run,
    cardUp: (): boolean => inner.cardText !== undefined,
    /** Picks the move and confirms it with the key, as the player does. */
    choose: (move: Move): void => {
      inner.model.cursor = { x: move.x, y: move.y, selected: move.pieceId, targets: [move] };
      m.press('Enter');
    },
  };
}
type Sitting = ReturnType<typeof sit>;

/** Closes the Board and opens it again, checking that the same game is there. */
function reopen(old: Sitting, seed: number): Sitting {
  const was = old.run();
  const text = serializeBoardRun(was);
  const moves = legalMoves(was.state);
  const bonus = was.state.reachBonus?.[was.state.turn];
  const written = stored() !== undefined;
  old.scene.shutdown();
  const next = sit(seed);
  expect(serializeBoardRun(next.run())).toBe(text);
  expect(next.run().resumed === true).toBe(written);
  expect(next.run().state.reachBonus?.[next.run().state.turn]).toBe(bonus);
  expect(legalMoves(next.run().state)).toEqual(moves);
  return next;
}

function playerMove(run: BoardRun, rng: ReturnType<typeof seedSfc32>): Move {
  const moves = legalMoves(run.state);
  const fights = moves.filter((m) => m.targetId !== -1);
  const nexus = fights.find((m) => m.x === 4 && m.y === 4);
  if (nexus) return nexus;
  if (fights.length > 0 && rng.int(4) > 0) return rng.pick(fights);
  return rng.int(2) === 0 ? rng.pick(moves) : chooseBoardMove(run.state, rng);
}

/** A whole game. With `leaving`, the Board is closed and reopened before every turn and during every fight. */
async function play(seed: number, leaving: boolean, seen: Set<string>): Promise<string> {
  localStorage.clear();
  const player = seedSfc32(seed, 'whole-game-player');
  let at = sit(seed);
  for (let turns = 0; at.run().state.endedBy === null; turns++) {
    expect(turns).toBeLessThan(MAX_TURNS);
    if (leaving) at = reopen(at, seed);
    for (let i = 0; at.cardUp() && i < 5; i++) await at.frame();
    expect(at.cardUp()).toBe(false);
    const before = save(at.run());
    const text = serializeBoardRun(at.run());
    // Often a fight when there is one, else the sensible move or any move, so games differ and end in different ways.
    const mine = before.turn === 0 ? playerMove(at.run(), player) : undefined;
    const asked = at.asks.length;
    const go = async (): Promise<void> => {
      if (mine) at.choose(mine);
      const from = at.asks.length;
      for (let i = 0; i < 5 && at.asks.length === from && serializeBoardRun(at.run()) === text; i++) await at.frame();
    };
    await go();
    let ask = at.asks.length > asked ? at.asks.at(-1) : undefined;
    let move: Move;
    let wins = true;
    if (ask) {
      // Nothing moves while the fight is on, and the save is the board as it was before it.
      await at.frame();
      expect(serializeBoardRun(at.run())).toBe(text);
      expect(stored()).toEqual(before);
      const pending = (at.scene as unknown as { pending: Move }).pending;
      if (leaving) {
        const old = ask;
        at = reopen(at, seed);
        await go();
        expect(at.asks).toHaveLength(1);
        ask = at.asks.at(-1) ?? old;
        expect(ask.req).toEqual(old.req);
        expect(ask.side).toBe(old.side);
        old.resolve({ attackerWins: false, attackerHp: 0, defenderHp: 1 }); // the closed Board's fight reports late
        await at.frame();
        expect(stored()).toEqual(before);
        expect(serializeBoardRun(at.run())).toBe(text);
      }
      move = pending;
      const fight = FIGHTS[(seed + before.fights) % FIGHTS.length] as (typeof FIGHTS)[number];
      wins = fight.result.attackerWins;
      seen.add(fight.name).add(`attacked by side ${String(before.turn)}`);
      ask.resolve(fight.result);
      for (let i = 0; i < 5; i++) await Promise.resolve();
    } else {
      const now = save(at.run());
      const moved = now.pieces.filter((p) => !before.pieces.some((q) => q[0] === p[0] && q[4] === p[4] && q[5] === p[5]));
      expect(moved).toHaveLength(1);
      const [id, , , , x, y] = moved[0] as Row;
      move = mine ?? { pieceId: id, x, y, targetId: -1 };
      expect(move).toEqual({ pieceId: id, x, y, targetId: -1 });
    }
    const want = afterMove(before, move, wins);
    expect(save(at.run())).toEqual(want);
    // A finished game is forgotten; an unfinished one is saved as it stands.
    expect(stored()).toEqual(want.endedBy === null ? want : undefined);
    if (want.endedBy === null) expect(at.run().state.reachBonus?.[want.turn]).toBe(reachBonusOf(want));
    if (want.endedBy === null) expect(legalMoves(at.run().state).length).toBeGreaterThan(0);
  }
  seen.add(`ended by ${String(at.run().state.endedBy)}`);
  const last = serializeBoardRun(at.run());
  for (let i = 0; i < 4; i++) await at.frame(); // the end card waits for a choice
  expect(at.cardUp()).toBe(true);
  expect(serializeBoardRun(at.run())).toBe(last);
  at.scene.shutdown();
  return last;
}

const notices: string[] = [];
let off = (): void => undefined;
beforeEach(() => {
  localStorage.clear();
  resetNotices();
  notices.length = 0;
  off = onNotice((n) => notices.push(n));
});
afterEach(() => { off(); });

describe('whole Board games', () => {
  it('play to a result by the rules, the same whether or not the Board is left at every step', async () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const straight = await play(seed, false, seen);
      expect(await play(seed, true, seen)).toBe(straight);
    }
    expect(notices).toEqual([]);
    expect([...seen].sort()).toEqual(expect.arrayContaining([...FIGHTS.map((f) => f.name), 'attacked by side 0', 'attacked by side 1', 'ended by nexus']));
  }, 20_000);

  it.each([
    ['more health wins', 90, 40, 0],
    ['equal health is a tie', 40, 40, -1],
  ] as const)('stop at the round limit: %s', async (_, mine, theirs, winner) => {
    // Both stand in corners, far from the Nexus and the power points, and neither heals on earth ground.
    localStorage.setItem(BOARD_KEY, JSON.stringify({ v: 1, seed: 1, fights: 0, turn: 0, round: 40, hold: [0, 0], winner: -1, endedBy: null, pieces: [[0, 'fiara', 0, mine, 0, 0], [1, 'fiara', 1, theirs, 8, 8]] }));
    const at = sit(1);
    at.choose({ pieceId: 0, x: 1, y: 0, targetId: -1 });
    for (let i = 0; i < 4; i++) await at.frame();
    expect(at.run().state).toMatchObject({ endedBy: 'cap', winner });
    expect(stored()).toBeUndefined();
    expect(at.cardUp()).toBe(true);
    at.scene.shutdown();
    expect(sit(2).run()).toMatchObject({ seed: 2, fights: 0, state: { round: 1, endedBy: null } });
    expect(notices).toEqual([]);
  });

  it.each([
    ['the attacker', FIGHTS[0], 0],
    ['the defender', FIGHTS[1], 1],
  ] as const)('end with a wipe for %s when the last enemy piece loses its square fight', async (_, fight, winner) => {
    localStorage.setItem(BOARD_KEY, JSON.stringify({ v: 1, seed: 1, fights: 6, turn: 0, round: 20, hold: [0, 0], winner: -1, endedBy: null, pieces: [[0, 'fiara', 0, 90, 0, 0], [1, 'fiara', 1, 90, 1, 0]] }));
    const at = sit(1);
    at.choose({ pieceId: 0, x: 1, y: 0, targetId: 1 });
    await at.frame();
    at.asks[0]?.resolve((fight as (typeof FIGHTS)[number]).result);
    for (let i = 0; i < 6 && at.run().state.endedBy === null; i++) await at.frame();
    expect(at.run().state).toMatchObject({ endedBy: 'wipe', winner });
    expect(at.run().state.pieces).toHaveLength(1);
    expect(at.run().state.pieces[0]).toMatchObject({ side: winner, hp: 90 - 65, x: 1, y: 0 });
    expect(stored()).toBeUndefined();
    at.scene.shutdown(); // left while the fight's result card is up
    expect(sit(2).run()).toMatchObject({ seed: 2, fights: 0, state: { round: 1, endedBy: null } });
    expect(notices).toEqual([]);
  });

  it('end when the player gives up, and neither the old game nor an unplayed new one comes back', async () => {
    const at = sit(1);
    at.choose(legalMoves(at.run().state)[0] as Move);
    await at.frame();
    for (let i = 0; i < 4 && at.run().state.turn !== 0; i++) await at.frame();
    expect(stored()?.round).toBe(2);
    at.press('Backspace');
    await at.frame();
    expect(at.run().state.endedBy).toBeNull();
    at.press('Backspace'); // the second press, while the question is open
    await at.frame(100);
    expect(at.run().state).toMatchObject({ endedBy: 'concede', winner: 1 });
    expect(stored()).toBeUndefined();
    at.press('Enter'); // the end card's "new game"
    await at.frame();
    expect(at.run().state).toMatchObject({ endedBy: null, round: 1, turn: 0 });
    expect(stored()).toBeUndefined();
    at.scene.shutdown();
    expect(sit(9).run()).toMatchObject({ seed: 9, fights: 0 });
    expect(notices).toEqual([]);
  });
});

describe('a damaged Board save', () => {
  const row = (id: number, side: 0 | 1): Row => [id, 'pax', side, 100, id, side * 8];
  const good = { v: 1, seed: 1, fights: 0, turn: 0, round: 3, hold: [0, 0], winner: -1, endedBy: null, pieces: [row(0, 0), row(1, 1)] };

  it.each([
    ['names a winner but no ending, so no piece could move', { winner: 0 }],
    ['has no pieces for the computer, on its turn', { turn: 1, pieces: [row(0, 0)] }],
    ['has no pieces for the player', { pieces: [row(1, 1)] }],
    ['has no pieces at all', { pieces: [] }],
  ])('is replaced by a new game, with a notice, when it %s', (_, damage) => {
    localStorage.setItem(BOARD_KEY, JSON.stringify({ ...good, ...damage }));
    const run = openBoardRun(5, false);
    expect(run).toMatchObject({ seed: 5, state: { round: 1, endedBy: null } });
    expect(legalMoves(run.state).length).toBeGreaterThan(0);
    expect(notices).toEqual([BOARD_UNREADABLE]);
  });

  it('is kept when nothing is wrong with it', () => {
    localStorage.setItem(BOARD_KEY, JSON.stringify(good));
    expect(openBoardRun(5, false)).toMatchObject({ seed: 1, resumed: true, state: { round: 3 } });
    expect(notices).toEqual([]);
  });
});
