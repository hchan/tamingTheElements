/**
 * Strategic board model (docs/design/archon-board.md slice A, rules FUN-DESIGN 2.30, paper rules in tools/sim/board-paper.ts).
 * Pure and deterministic: no fight sim state, no Date or Math.random; randomness only through seeded streams (see `randomDraft`).
 * The board decides WHO fights WHERE; the fight result is handed in as a boolean (`applyMove`).
 * Exported from `src/core/index.ts` (slice C).
 */
import { seedSfc32 } from '../rng/seed';

export type BoardElement = 'fire' | 'water' | 'air' | 'earth';
export type BoardBand = BoardElement | 'void';
export type Side = 0 | 1;
export type EndedBy = 'wipe' | 'nexus' | 'cap' | 'concede';

export interface BoardHero {
  readonly id: string;
  readonly element: BoardElement;
  readonly maxHealth: number;
  readonly speed: number;
}

const ROSTER_ROWS: ReadonlyArray<readonly [string, BoardElement, number, number]> = [
  ['fiara', 'fire', 130, 7], ['lavax', 'fire', 100, 6], ['sindarosa', 'fire', 100, 7],
  ['kindrel', 'fire', 85, 8], ['brazgor', 'fire', 150, 5], ['ouroth', 'fire', 130, 6],
  ['curomo', 'water', 100, 6], ['ishimi', 'water', 100, 7], ['morblass', 'water', 100, 7],
  ['nykra', 'water', 100, 7], ['glimmaw', 'water', 95, 6], ['abyssor', 'water', 140, 4],
  ['cyclonius', 'air', 100, 7], ['echo', 'air', 100, 6], ['wispera', 'air', 100, 5],
  ['hyalia', 'air', 99, 5], ['zephra', 'air', 75, 8], ['vortigal', 'air', 115, 7],
  ['pax', 'earth', 150, 5], ['rokcore', 'earth', 120, 7], ['treenoc', 'earth', 90, 6],
  ['quarrak', 'earth', 140, 4], ['durrok', 'earth', 120, 7], ['umbrel', 'earth', 100, 5],
];
/** The 24 playable heroes (maxHealth and speed copied from src/core/data/characters.ts, 6 per element). */
export const BOARD_ROSTER: readonly BoardHero[] = ROSTER_ROWS.map(([id, element, maxHealth, speed]) => ({
  id,
  element,
  maxHealth,
  speed,
}));

export const BOARD_SIZE = 9;
export const NEXUS = 4;
export const MAX_ROUNDS = 40;
export const NEXUS_HOLD_TURNS = 3;
export const TEAM_SIZE = 8;
export const MAX_PER_ELEMENT = 2;
/** Outer ring to centre. */
const BANDS: readonly BoardBand[] = ['earth', 'water', 'air', 'fire', 'void'];

export function ringOf(x: number, y: number): number {
  const n = BOARD_SIZE - 1;
  return Math.min(x, y, n - x, n - y);
}
export function bandOf(x: number, y: number): BoardBand {
  return BANDS[ringOf(x, y)] as BoardBand;
}
export function inBounds(x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < BOARD_SIZE && y < BOARD_SIZE;
}
/** Squares per move by hero speed: 7+ is 3, 4 or less is 1, else 2. */
export function reachOf(speed: number): number {
  return speed >= 7 ? 3 : speed <= 4 ? 1 : 2;
}

// ---- Draft ------------------------------------------------------------------------------------------------------

export interface DraftState {
  readonly roster: readonly BoardHero[];
  /** Roster indexes picked so far, in order; pick i belongs to side i % 2. */
  readonly picks: number[];
}

export function newDraft(roster: readonly BoardHero[] = BOARD_ROSTER): DraftState {
  return { roster, picks: [] };
}
export function draftSide(d: DraftState): Side {
  return (d.picks.length % 2) as Side;
}
export function draftDone(d: DraftState): boolean {
  return d.picks.length >= TEAM_SIZE * 2;
}
/** Roster indexes the side to pick may take: not taken, and under the per-element cap for that side. */
export function legalPicks(d: DraftState): number[] {
  if (draftDone(d)) return [];
  const side = draftSide(d);
  const count: Record<string, number> = {};
  d.picks.forEach((idx, i) => {
    if (i % 2 === side) {
      const el = (d.roster[idx] as BoardHero).element;
      count[el] = (count[el] ?? 0) + 1;
    }
  });
  const out: number[] = [];
  d.roster.forEach((h, idx) => {
    if (!d.picks.includes(idx) && (count[h.element] ?? 0) < MAX_PER_ELEMENT) out.push(idx);
  });
  return out;
}
export function draftPick(d: DraftState, heroIndex: number): void {
  if (!legalPicks(d).includes(heroIndex)) throw new RangeError(`illegal draft pick ${String(heroIndex)}`);
  d.picks.push(heroIndex);
}
/** A whole draft of seeded random legal picks (stream `board-draft`). */
export function randomDraft(seed: number, roster: readonly BoardHero[] = BOARD_ROSTER): DraftState {
  const rng = seedSfc32(seed, 'board-draft');
  const d = newDraft(roster);
  while (!draftDone(d)) draftPick(d, rng.pick(legalPicks(d)));
  return d;
}

// ---- Board ------------------------------------------------------------------------------------------------------

export interface Piece {
  readonly id: number;
  readonly hero: BoardHero;
  readonly side: Side;
  hp: number;
  x: number;
  y: number;
}

export interface BoardState {
  pieces: Piece[];
  turn: Side;
  /** 1-based round; a round is one turn per side. */
  round: number;
  /** Consecutive own turns each side has ended on the Nexus. */
  hold: [number, number];
  winner: Side | -1;
  endedBy: EndedBy | null;
  /**
   * Optional start-of-turn hook, default absent (off). Called with the side whose turn begins, after the usual heal; its return value is
   * that side's extra move reach until its next turn start. Set by `enablePowerPoints` (power-points.ts); not serialised.
   */
  turnStart?: (side: Side) => number;
  /** Extra move reach per side from the hook, absent when the hook is off. */
  reachBonus?: [number, number];
}

/** Builds the start position from a finished draft: near row (y 0 for side 0, y 8 for side 1), 4 each side of the empty centre column. */
export function boardFromDraft(d: DraftState): BoardState {
  if (!draftDone(d)) throw new RangeError('draft is not finished');
  const pieces: Piece[] = [];
  const nextSlot = [0, 0];
  d.picks.forEach((idx, i) => {
    const side = (i % 2) as Side;
    const slot = nextSlot[side] as number;
    nextSlot[side] = slot + 1;
    const hero = d.roster[idx] as BoardHero;
    pieces.push({ id: i, hero, side, hp: hero.maxHealth, x: slot < 4 ? slot : slot + 1, y: side === 0 ? 0 : BOARD_SIZE - 1 });
  });
  return { pieces, turn: 0, round: 1, hold: [0, 0], winner: -1, endedBy: null };
}

export function newBoard(seed: number): BoardState {
  return boardFromDraft(randomDraft(seed));
}

export function pieceAt(s: BoardState, x: number, y: number): Piece | undefined {
  return s.pieces.find((p) => p.x === x && p.y === y);
}

export interface Move {
  readonly pieceId: number;
  readonly x: number;
  readonly y: number;
  /** Id of the enemy piece on the target square, or -1 for a plain step. */
  readonly targetId: number;
}

/** Legal moves for the side to move: 8-way flood fill up to the hero's reach over empty squares; the first enemy met ends that path and is a contest. */
export function legalMoves(s: BoardState): Move[] {
  if (s.winner !== -1 || s.endedBy !== null) return [];
  const out: Move[] = [];
  for (const p of s.pieces) {
    if (p.side !== s.turn) continue;
    const seen = new Set<number>([p.x * BOARD_SIZE + p.y]);
    let frontier: Array<[number, number]> = [[p.x, p.y]];
    for (let step = 0; step < reachOf(p.hero.speed) + (s.reachBonus?.[p.side] ?? 0); step++) {
      const next: Array<[number, number]> = [];
      for (const [cx, cy] of frontier) {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const nx = cx + dx;
            const ny = cy + dy;
            if ((dx === 0 && dy === 0) || !inBounds(nx, ny) || seen.has(nx * BOARD_SIZE + ny)) continue;
            seen.add(nx * BOARD_SIZE + ny);
            const o = pieceAt(s, nx, ny);
            if (!o) {
              out.push({ pieceId: p.id, x: nx, y: ny, targetId: -1 });
              next.push([nx, ny]);
            } else if (o.side !== p.side) {
              out.push({ pieceId: p.id, x: nx, y: ny, targetId: o.id });
            }
          }
        }
      }
      frontier = next;
    }
  }
  return out;
}

export function isLegalMove(s: BoardState, m: Move): boolean {
  return legalMoves(s).some((l) => l.pieceId === m.pieceId && l.x === m.x && l.y === m.y && l.targetId === m.targetId);
}

/** The stage band of a contest at the target square (the Nexus is the plain void stage). */
export function contestBand(m: Move): BoardBand {
  return bandOf(m.x, m.y);
}

/** A drawn fight (time over) is decided by remaining board health; the defender keeps the square on equal health. */
export function attackerWinsByHealth(attacker: Piece, defender: Piece): boolean {
  return attacker.hp > defender.hp;
}

export function sideHealth(s: BoardState, side: Side): number {
  return s.pieces.filter((p) => p.side === side).reduce((n, p) => n + p.hp, 0);
}

function healSide(s: BoardState, side: Side): void {
  for (const p of s.pieces) {
    if (p.side === side && bandOf(p.x, p.y) === p.hero.element) {
      p.hp = Math.min(p.hero.maxHealth, p.hp + Math.ceil(p.hero.maxHealth / 10));
    }
  }
}

function endTurn(s: BoardState, counted: boolean): void {
  const mover = s.turn;
  for (const side of [0, 1] as const) {
    if (!s.pieces.some((p) => p.side === side)) {
      s.winner = (1 - side) as Side;
      s.endedBy = 'wipe';
      return;
    }
  }
  if (counted) {
    const occ = pieceAt(s, NEXUS, NEXUS);
    for (const side of [0, 1] as const) {
      s.hold[side] = occ && occ.side === side ? s.hold[side] + (side === mover ? 1 : 0) : 0;
      if (s.hold[side] >= NEXUS_HOLD_TURNS) {
        s.winner = side;
        s.endedBy = 'nexus';
        return;
      }
    }
  }
  if (mover === 1) {
    if (s.round >= MAX_ROUNDS) {
      const a = sideHealth(s, 0);
      const b = sideHealth(s, 1);
      s.winner = a === b ? -1 : a > b ? 0 : 1;
      s.endedBy = 'cap';
      return;
    }
    s.round++;
  }
  s.turn = (1 - mover) as Side;
  healSide(s, s.turn);
  if (s.turnStart) {
    s.reachBonus ??= [0, 0];
    s.reachBonus[s.turn] = s.turnStart(s.turn);
  }
}

/**
 * Plays one move. For a contest, `attackerWins` is the fight result (ignored for a plain step). The winner keeps the square and loses half
 * of the loser's max health (never below 1); the loser leaves the board. Heals the next mover, advances the turn and checks the end.
 */
export function applyMove(s: BoardState, m: Move, attackerWins = true): void {
  if (!isLegalMove(s, m)) throw new RangeError('illegal board move');
  const a = s.pieces.find((p) => p.id === m.pieceId) as Piece;
  if (m.targetId === -1) {
    a.x = m.x;
    a.y = m.y;
  } else {
    const d = s.pieces.find((p) => p.id === m.targetId) as Piece;
    const [w, l] = attackerWins ? [a, d] : [d, a];
    w.hp = Math.max(1, w.hp - Math.floor(l.hero.maxHealth / 2));
    s.pieces.splice(s.pieces.indexOf(l), 1);
    if (attackerWins) {
      a.x = m.x;
      a.y = m.y;
    }
  }
  endTurn(s, true);
}

/** The side to move has no legal move: the turn passes (the Nexus hold is not counted). */
export function passTurn(s: BoardState): void {
  if (s.endedBy !== null || legalMoves(s).length > 0) throw new RangeError('cannot pass');
  endTurn(s, false);
}
