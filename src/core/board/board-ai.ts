/**
 * Board-level AI (idea archon-board-ai): picks one legal move for the side to move on the pure board model.
 * Priorities: 1 keep a threatened piece out of danger, 2 take or hold the Nexus, 3 attack only where the attacker wins by health,
 * 4 step toward the Nexus. Deterministic: the only randomness is the passed seeded stream (tie breaks). Not exported from index.ts yet.
 */
import type { Sfc32 } from '../rng/sfc32';
import { NEXUS, attackerWinsByHealth, bandOf, legalMoves, reachOf } from './board';
import type { BoardState, Move, Piece } from './board';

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

/** Chooses a legal move for the side to move. Throws when there is none (the caller passes the turn via `passTurn`). */
export function chooseBoardMove(state: BoardState, rng: Sfc32, difficulty: BoardDifficulty = 'normal'): Move {
  const moves = legalMoves(state);
  if (moves.length === 0) throw new RangeError('no legal board move');
  if (difficulty === 'easy' && rng.int(2) === 0) return rng.pick(moves);
  const byId = (id: number): Piece => state.pieces.find((p) => p.id === id) as Piece;
  const wins = (m: Move): boolean => m.targetId === -1 || attackerWinsByHealth(byId(m.pieceId), byId(m.targetId));
  const sound = moves.filter((m) => wins(m));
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
  const take = (difficulty === 'hard' ? safe : sound).filter((m) => m.x === NEXUS && m.y === NEXUS);
  if (take.length > 0) return rng.pick(take);
  const holdId = onNexus && onNexus.side === state.turn ? onNexus.id : -1;

  // 3. Favourable attacks, safe landing preferred on hard.
  const attacks = (difficulty === 'hard' ? safe : sound).filter((m) => m.targetId !== -1 && m.pieceId !== holdId);
  if (attacks.length > 0) {
    return best(attacks, (m) => (byId(m.targetId).hp - byId(m.pieceId).hp) * 16 + rng.int(16));
  }

  // 4. Step toward the Nexus with a safe piece; else any non-losing move; else anything.
  const steps = safe.filter((m) => m.pieceId !== holdId);
  const pool = steps.length > 0 ? steps : sound.filter((m) => m.pieceId !== holdId);
  const fallback = pool.length > 0 ? pool : moves;
  return best(fallback, (m) => stepScore(m, byId(m.pieceId), rng));
}
