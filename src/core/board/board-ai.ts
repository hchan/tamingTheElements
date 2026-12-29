/**
 * Board-level AI (idea archon-board-ai): picks one legal move for the side to move on the pure board model.
 * Easy and Normal priorities: 1 keep a threatened piece out of danger, 2 take or hold the Nexus, 3 attack only where the attacker
 * wins by health, 4 step toward the Nexus. Hard instead judges each move by the position after the opponent's worst reply.
 * Deterministic: the only randomness is the passed seeded stream (tie breaks).
 */
import type { Sfc32 } from '../rng/sfc32';
import { NEXUS, NEXUS_HOLD_TURNS, applyMove, attackerWinsByHealth, bandOf, legalMoves, pieceAt, reachOf } from './board';
import type { BoardState, Move, Piece, Side } from './board';

export type BoardDifficulty = 'easy' | 'normal' | 'hard';

const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

/** Enemies (other than `ignoreId`) that could reach (x, y) and would win the contest by health. Reach ignores blocking (an upper bound). */
function threats(s: BoardState, p: Piece, x: number, y: number, ignoreId: number): number {
  let n = 0;
  for (const e of s.pieces) {
    if (e.side === p.side || e.id === ignoreId) continue;
    if (cheb(e.x, e.y, x, y) <= reachOf(e.hero.speed) && attackerWinsByHealth(e, p)) n++;
  }
  return n;
}

/** Tie-break: prefer own element band and closeness to the Nexus, then the seeded stream. */
function stepScore(m: Move, p: Piece, rng: Sfc32): number {
  const own = bandOf(m.x, m.y) === p.hero.element ? 1 : 0;
  return (own * 2 - cheb(m.x, m.y, NEXUS, NEXUS)) * 16 + rng.int(16);
}

function best(ms: readonly Move[], score: (m: Move) => number): Move {
  let b = ms[0] as Move;
  let bs = score(b);
  for (let i = 1; i < ms.length; i++) {
    const sc = score(ms[i] as Move);
    if (sc > bs) {
      bs = sc;
      b = ms[i] as Move;
    }
  }
  return b;
}

// ---- Hard: one move and the opponent's reply ---------------------------------------------------------------------

/** A won game. The other weights are against one point of health. */
const WIN = 1_000_000;
const ALIVE = 100;
const HOLD_TURN = 150;
const ON_NEXUS = 60;
const PER_STEP_IN = 4;
const OWN_BAND = 6;

/** A copy to try moves on. The power-point hook reads the real board's pieces, so the copy goes without it. */
function copyOf(s: BoardState): BoardState {
  return {
    pieces: s.pieces.map((p) => ({ ...p })),
    turn: s.turn,
    round: s.round,
    hold: [s.hold[0], s.hold[1]],
    winner: s.winner,
    endedBy: s.endedBy,
    ...(s.reachBonus ? { reachBonus: [s.reachBonus[0], s.reachBonus[1]] as [number, number] } : {}),
  };
}

const beats = (s: BoardState, m: Move): boolean =>
  m.targetId === -1 || attackerWinsByHealth(s.pieces.find((p) => p.id === m.pieceId) as Piece, s.pieces.find((p) => p.id === m.targetId) as Piece);

function after(s: BoardState, m: Move): BoardState {
  const next = copyOf(s);
  applyMove(next, m, beats(next, m));
  return next;
}

/** The side to move can win a contest against `target`. The distance check first spares most of the path searches. */
function canBeat(s: BoardState, target: Piece): boolean {
  const near = s.pieces.some(
    (p) => p.side === s.turn && attackerWinsByHealth(p, target) && cheb(p.x, p.y, target.x, target.y) <= reachOf(p.hero.speed) + (s.reachBonus?.[p.side] ?? 0),
  );
  return near && legalMoves(s).some((m) => m.targetId === target.id && beats(s, m));
}

/** What the position is worth to `me`: living pieces and their health, closeness to the Nexus, own element squares, Nexus hold. */
function worth(s: BoardState, me: Side): number {
  if (s.endedBy !== null) return s.winner === -1 ? 0 : s.winner === me ? WIN : -WIN;
  const on = pieceAt(s, NEXUS, NEXUS);
  // One turn short of the hold: the holder wins by moving another piece, unless the other side is to move and can beat it now.
  if (on && s.hold[on.side] >= NEXUS_HOLD_TURNS - 1 && (on.side === s.turn || !canBeat(s, on))) return on.side === me ? WIN : -WIN;
  let v = on ? (on.side === me ? 1 : -1) * (ON_NEXUS + HOLD_TURN * s.hold[on.side]) : 0;
  for (const p of s.pieces) {
    const w = ALIVE + p.hp + PER_STEP_IN * (NEXUS - cheb(p.x, p.y, NEXUS, NEXUS)) + (bandOf(p.x, p.y) === p.hero.element ? OWN_BAND : 0);
    v += p.side === me ? w : -w;
  }
  return v;
}

/**
 * The move's worth after the worst reply. It stops as soon as that falls under `floor`, the best move so far. Only replies that change much are tried (winning contests and steps onto the Nexus);
 * any other reply is stood for by the position as it is, with the opponent's hold counted if it keeps the Nexus.
 */
function lookAhead(s: BoardState, m: Move, floor: number): number {
  const me = s.turn;
  const next = after(s, m);
  if (next.endedBy !== null) return worth(next, me);
  const quiet = copyOf(next);
  quiet.turn = me;
  const on = pieceAt(quiet, NEXUS, NEXUS);
  if (on && on.side !== me && ++quiet.hold[on.side] >= NEXUS_HOLD_TURNS) return -WIN;
  let low = worth(quiet, me);
  for (const r of legalMoves(next)) {
    if (low < floor) break;
    const big = r.targetId !== -1 ? beats(next, r) : r.x === NEXUS && r.y === NEXUS;
    if (big) low = Math.min(low, worth(after(next, r), me));
  }
  return low;
}

function hardMove(s: BoardState, moves: readonly Move[], rng: Sfc32): Move {
  let floor = -2 * WIN;
  return best(moves, (m) => {
    const v = lookAhead(s, m, floor);
    if (v > floor) floor = v;
    return v * 16 + rng.int(16);
  });
}

/** Chooses a legal move for the side to move. Throws when there is none (the caller passes the turn via `passTurn`). */
export function chooseBoardMove(state: BoardState, rng: Sfc32, difficulty: BoardDifficulty = 'normal'): Move {
  const moves = legalMoves(state);
  if (moves.length === 0) throw new RangeError('no legal board move');
  if (difficulty === 'easy' && rng.int(2) === 0) return rng.pick(moves);
  const byId = (id: number): Piece => state.pieces.find((p) => p.id === id) as Piece;
  const wins = (m: Move): boolean => m.targetId === -1 || attackerWinsByHealth(byId(m.pieceId), byId(m.targetId));
  const sound = moves.filter((m) => wins(m));
  if (difficulty === 'hard') return hardMove(state, sound.length > 0 ? sound : moves, rng);
  const safe = sound.filter((m) => threats(state, byId(m.pieceId), m.x, m.y, m.targetId) === 0);

  // 1. Retreat the most threatened piece (lowest health first) to a safe square.
  const endangered = state.pieces
    .filter((p) => p.side === state.turn && threats(state, p, p.x, p.y, -1) > 0)
    .sort((a, b) => a.hp - b.hp || a.id - b.id);
  for (const p of endangered) {
    const mine = safe.filter((m) => m.pieceId === p.id);
    if (mine.length > 0) return best(mine, (m) => (m.targetId !== -1 ? 64 * 16 : 0) + stepScore(m, p, rng));
  }

  // 2. Take the Nexus; once held, move something else (the hold counts on own turns ending on it).
  const onNexus = state.pieces.find((p) => p.x === NEXUS && p.y === NEXUS);
  const take = sound.filter((m) => m.x === NEXUS && m.y === NEXUS);
  if (take.length > 0) return rng.pick(take);
  const holdId = onNexus && onNexus.side === state.turn ? onNexus.id : -1;

  // 3. Favourable attacks.
  const attacks = sound.filter((m) => m.targetId !== -1 && m.pieceId !== holdId);
  if (attacks.length > 0) {
    return best(attacks, (m) => (byId(m.targetId).hp - byId(m.pieceId).hp) * 16 + rng.int(16));
  }

  // 4. Step toward the Nexus with a safe piece; else any non-losing move; else anything.
  const steps = safe.filter((m) => m.pieceId !== holdId);
  const pool = steps.length > 0 ? steps : sound.filter((m) => m.pieceId !== holdId);
  const fallback = pool.length > 0 ? pool : moves;
  return best(fallback, (m) => stepScore(m, byId(m.pieceId), rng));
}
