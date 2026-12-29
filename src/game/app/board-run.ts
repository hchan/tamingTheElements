import {
  BOARD_ROSTER, BOARD_SIZE, applyMove, contestBand, isLegalMove, newBoard, passTurn, legalMoves,
  type BoardBand, type BoardState, type Move, type Piece,
} from '../../core';
import { ARCADE_AI_LEVELS, type ArcadeAiLevel } from './arcade-pick';
import { forgetStored, heldText, writeOrHold, type TourStorage } from './tour-store';

/** Strategic board run (docs/design/archon-board.md slice C): its own save key, never the Tour run, Classic save or settings. */
export const BOARD_KEY = 'tte.board.v1';

export interface BoardRun {
  readonly seed: number;
  readonly state: BoardState;
  /** Fights resolved so far; with the seed it picks each fight's match seed. */
  fights: number;
  /** Set on a game picked up from the save (`board-save.ts`), so the Board can say so; never saved. */
  readonly resumed?: boolean;
  /** The computer level chosen on Versus when the game began, saved with it; absent (an older save) means the default. */
  readonly level?: ArcadeAiLevel;
}

/** What the fight sim needs to start one board fight. */
export interface FightRequest {
  readonly stage: BoardBand;
  readonly attackerHero: string;
  readonly defenderHero: string;
  readonly matchSeed: number;
  /** The game's computer level (`BoardRun.level`). */
  readonly level?: ArcadeAiLevel;
}

/** The `level` property, left out altogether when there is none. */
export const levelPart = (level: ArcadeAiLevel | undefined): { readonly level?: ArcadeAiLevel } => (level ? { level } : {});

export function newBoardRun(seed: number, level?: ArcadeAiLevel): BoardRun {
  return { seed: seed | 0, state: newBoard(seed), fights: 0, ...levelPart(level) };
}

/** Integer-only match seed from the board seed, the turn count and the fight count. */
export function fightSeed(run: BoardRun): number {
  const turns = (run.state.round - 1) * 2 + run.state.turn;
  return (Math.imul(run.seed ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(turns + 1, 0xc2b2ae35) + Math.imul(run.fights + 1, 0x27d4eb2f)) | 0;
}

/** The fight a contest move starts; undefined for a plain step or an illegal move. */
export function fightFor(run: BoardRun, m: Move): FightRequest | undefined {
  if (m.targetId === -1 || !isLegalMove(run.state, m)) return undefined;
  const a = run.state.pieces.find((p) => p.id === m.pieceId) as Piece;
  const d = run.state.pieces.find((p) => p.id === m.targetId) as Piece;
  return { stage: contestBand(m), attackerHero: a.hero.id, defenderHero: d.hero.id, matchSeed: fightSeed(run), ...levelPart(run.level) };
}

/** Plays the move; for a contest `attackerWins` is the fight result read back from the match. Passes when the next mover is stuck. */
export function playMove(run: BoardRun, m: Move, attackerWins = true): void {
  applyMove(run.state, m, attackerWins);
  if (m.targetId !== -1) run.fights++;
  if (run.state.endedBy === null && legalMoves(run.state).length === 0) passTurn(run.state);
}

export function serializeBoardRun(run: BoardRun): string {
  const s = run.state;
  return JSON.stringify({
    v: 1, seed: run.seed, fights: run.fights, turn: s.turn, round: s.round, hold: s.hold, winner: s.winner, endedBy: s.endedBy,
    pieces: s.pieces.map((p) => [p.id, p.hero.id, p.side, p.hp, p.x, p.y]),
    level: run.level,
  });
}

/**
 * The most life a piece may have in a save: the highest maximum any board hero has had. A save above its hero's present maximum
 * (a later release lowered it) is cut to that maximum, so the game is kept; above this it is damaged. Raise it, never lower it.
 */
export const SAVED_LIFE_CEILING = 150;

const int = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** Parses a saved run; undefined for anything absent, corrupt or inconsistent with the roster. */
export function parseBoardRun(text: string | null | undefined): BoardRun | undefined {
  try {
    const o = JSON.parse(text ?? '') as Record<string, unknown>;
    if (o['v'] !== 1 || !int(o['seed']) || !int(o['fights']) || o['fights'] < 0 || !int(o['round']) || o['round'] < 1 || !Array.isArray(o['pieces']) || !Array.isArray(o['hold'])) return undefined;
    const turn = o['turn'];
    const winner = o['winner'];
    const endedBy = o['endedBy'];
    if ((turn !== 0 && turn !== 1) || (winner !== -1 && winner !== 0 && winner !== 1)) return undefined;
    if (endedBy !== null && endedBy !== 'wipe' && endedBy !== 'nexus' && endedBy !== 'cap' && endedBy !== 'concede') return undefined;
    const hold = o['hold'] as unknown[];
    if (hold.length !== 2 || !int(hold[0]) || !int(hold[1]) || hold[0] < 0 || hold[1] < 0) return undefined;
    const pieces: Piece[] = [];
    for (const row of o['pieces'] as unknown[]) {
      if (!Array.isArray(row) || row.length !== 6) return undefined;
      const [id, heroId, side, hp, x, y] = row as unknown[];
      const hero = BOARD_ROSTER.find((h) => h.id === heroId);
      if (!hero || !int(id) || (side !== 0 && side !== 1) || !int(hp) || hp < 1 || hp > SAVED_LIFE_CEILING || !int(x) || !int(y) || x < 0 || x >= BOARD_SIZE || y < 0 || y >= BOARD_SIZE) return undefined;
      if (pieces.some((p) => p.id === id || (p.x === x && p.y === y))) return undefined;
      pieces.push({ id, hero, side, hp: Math.min(hp, hero.maxHealth), x, y });
    }
    // A game still in play has no winner and a piece for the side to move; anything else is a board that stays stuck.
    if (endedBy === null && (winner !== -1 || !pieces.some((p) => p.side === turn))) return undefined;
    const state: BoardState = { pieces, turn, round: o['round'], hold: [hold[0], hold[1]], winner, endedBy };
    // Absent in older saves; anything unknown is dropped rather than losing the game.
    return { seed: o['seed'], state, fights: o['fights'], ...levelPart(ARCADE_AI_LEVELS.find((l) => l === o['level'])) };
  } catch {
    return undefined;
  }
}

export function loadBoardRun(storage: TourStorage | undefined): BoardRun | undefined {
  try {
    return parseBoardRun(heldText(storage, BOARD_KEY) ?? storage?.getItem(BOARD_KEY));
  } catch {
    return undefined;
  }
}

/** Saves the run (false when storage is missing or refuses, and then the page holds it); resume with `loadBoardRun`. */
export function saveBoardRun(storage: TourStorage | undefined, run: BoardRun): boolean {
  return writeOrHold(storage, BOARD_KEY, serializeBoardRun(run));
}

export function clearBoardRun(storage: TourStorage | undefined): void {
  forgetStored(storage, BOARD_KEY);
}
