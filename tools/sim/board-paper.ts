/**
 * Throwaway paper-prototype simulator for the strategic board (docs/FUN-DESIGN.md "2.30 Strategic board: paper prototype").
 * Runs on the pure model src/core/board/board.ts (slice B); only fight odds (`winProb`) and the greedy AI live here.
 * Not the real sim: a fight is a weighted coin flip, not a 50 Hz match. Run: `pnpm exec tsx tools/sim/board-paper.ts [games]`.
 * Own tiny seeded PRNG (this file is outside src/core, so the determinism ESLint rules do not apply, but runs are repeatable).
 */
import { pathToFileURL } from 'node:url';

import {
  applyMove,
  bandOf,
  legalMoves,
  newBoard,
  passTurn,
  type BoardBand,
  type BoardState,
  type Move,
  type Piece,
} from '../../src/core/board/board';
import { chooseBoardMove, type BoardDifficulty } from '../../src/core/board/board-ai';
import { enablePowerPoints, heldPoints, powerPointsFor } from '../../src/core/board/power-points';
import { seedSfc32 } from '../../src/core/rng/seed';

const BEATS: Record<string, string> = { water: 'fire', earth: 'water', air: 'earth', fire: 'air' };

let seed = 1;
const rnd = (): number => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)] as T;

function winProb(a: Piece, d: Piece, stage: BoardBand): number {
  const score = (p: Piece, o: Piece): number =>
    p.hp + (p.hero.element === stage ? 40 : 0) + (BEATS[p.hero.element] === o.hero.element ? 30 : 0) - (BEATS[o.hero.element] === p.hero.element ? 30 : 0);
  const sa = Math.max(5, score(a, d));
  const sd = Math.max(5, score(d, a));
  return sa / (sa + sd);
}

interface Result {
  winner: -1 | 0 | 1;
  rounds: number;
  fights: number;
  wins: Record<string, number>;
  fightsBy: Record<string, number>;
  by: 'wipe' | 'nexus' | 'draw';
  held: [number, number];
}

function game(gameSeed: number, ai: BoardPaperAi, powerPoints = false): Result {
  const st: BoardState = newBoard(gameSeed);
  const res: Result = { winner: -1, rounds: 0, fights: 0, wins: {}, fightsBy: {}, by: 'draw', held: [0, 0] };
  const points = powerPoints ? powerPointsFor(gameSeed) : [];
  if (powerPoints) enablePowerPoints(st, points);
  const byId = (id: number): Piece => st.pieces.find((p) => p.id === id) as Piece;
  const aiRng = ai === 'greedy' ? null : seedSfc32(gameSeed, 'board-paper-ai');
  while (st.endedBy === null) {
    const moves = legalMoves(st);
    if (!moves.length) { passTurn(st); continue; }
    let best: Move | undefined;
    if (aiRng !== null && ai !== 'greedy') {
      best = chooseBoardMove(st, aiRng, ai as BoardDifficulty);
    } else {
    // Greedy AI: best fight with win prob >= 0.55; else step toward the Nexus (own pieces) or nearest enemy.
    let bp = 0.55;
    for (const m of moves) {
      if (m.targetId === -1) continue;
      const pr = winProb(byId(m.pieceId), byId(m.targetId), bandOf(m.x, m.y));
      if (pr >= bp) { bp = pr; best = m; }
    }
    if (!best) {
      const safe = moves.filter((m) => m.targetId === -1);
      const score = (m: Move): number => {
        const dc = Math.max(Math.abs(m.x - 4), Math.abs(m.y - 4));
        const own = bandOf(m.x, m.y) === byId(m.pieceId).hero.element ? 1 : 0;
        return -dc + own * 0.5 + rnd();
      };
      best = safe.sort((a, b) => score(b) - score(a))[0] ?? pick(moves);
    }
    }
    if (best === undefined) throw new Error('board-paper: no move chosen');
    if (best.targetId !== -1) {
      const a = byId(best.pieceId), d = byId(best.targetId);
      const aWins = rnd() < winProb(a, d, bandOf(best.x, best.y));
      const [w, l] = aWins ? [a, d] : [d, a];
      res.fights++;
      res.fightsBy[w.hero.element] = (res.fightsBy[w.hero.element] ?? 0) + 1;
      res.fightsBy[l.hero.element] = (res.fightsBy[l.hero.element] ?? 0) + 1;
      res.wins[w.hero.element] = (res.wins[w.hero.element] ?? 0) + 1;
      applyMove(st, best, aWins);
    } else {
      applyMove(st, best);
    }
  }
  res.rounds = st.round;
  res.winner = st.winner;
  if (powerPoints) res.held = [heldPoints(points, st.pieces, 0).length, heldPoints(points, st.pieces, 1).length];
  // Paper games never concede; a concession would count as a wipe (the other side wins outright).
  res.by = st.endedBy === 'cap' ? 'draw' : st.endedBy === 'concede' ? 'wipe' : st.endedBy;
  return res;
}

const DEFAULT_GAMES = 2000;
export const BOARD_PAPER_AIS = ['greedy', 'easy', 'normal', 'hard'] as const;
export type BoardPaperAi = (typeof BOARD_PAPER_AIS)[number];
const USAGE = `usage: tsx tools/sim/board-paper.ts [games] [--ai greedy|easy|normal|hard] [--power-points]  (default ${DEFAULT_GAMES} games, greedy)`;
/** Parse `[games] [--ai X] [--power-points]` (argv = process.argv.slice(2)): games digits only, a positive safe integer; ai defaults to greedy. */
export function parseBoardPaperArgs(argv: readonly string[]): { games: number; ai: BoardPaperAi; powerPoints: boolean } | { error: string } {
  let raw: string | undefined;
  let ai: BoardPaperAi = 'greedy';
  let powerPoints = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    if (a === '--ai') {
      const v = argv[++i];
      if (!(BOARD_PAPER_AIS as readonly string[]).includes(v as string)) {
        return { error: `board-paper: invalid argument --ai ${JSON.stringify(v)}: expected one of ${BOARD_PAPER_AIS.join(', ')}.\n${USAGE}` };
      }
      ai = v as BoardPaperAi;
    } else if (a === '--power-points') {
      if (powerPoints) return { error: `board-paper: repeated argument --power-points.\n${USAGE}` };
      powerPoints = true;
    } else if (raw === undefined) raw = a;
    else return { error: `board-paper: unexpected argument ${JSON.stringify(a)}.\n${USAGE}` };
  }
  if (raw === undefined) return { games: DEFAULT_GAMES, ai, powerPoints };
  const n = /^[0-9]+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(n) || n < 1) {
    return { error: `board-paper: invalid argument games ${JSON.stringify(raw)}: expected a positive integer (digits only).\n${USAGE}` };
  }
  return { games: n, ai, powerPoints };
}

function main(): void {
const parsed = parseBoardPaperArgs(process.argv.slice(2));
if ('error' in parsed) {
  console.error(parsed.error);
  process.exit(2);
}
const games = parsed.games;
const ai = parsed.ai;
const held = [0, 0];
let w0 = 0, w1 = 0, dr = 0, wipe = 0, nex = 0, tmo = 0, rounds = 0, fights = 0;
const ew: Record<string, number> = {}, ef: Record<string, number> = {};
const lens: number[] = [];
for (let g = 0; g < games; g++) {
  seed = g + 1;
  const r = game(g + 1, ai, parsed.powerPoints);
  held[0] = (held[0] as number) + r.held[0]; held[1] = (held[1] as number) + r.held[1];
  if (r.winner === 0) w0++; else if (r.winner === 1) w1++; else dr++;
  if (r.by === 'wipe') wipe++; else if (r.by === 'nexus') nex++; else tmo++;
  rounds += r.rounds; fights += r.fights; lens.push(r.rounds);
  for (const k of Object.keys(r.fightsBy)) { ef[k] = (ef[k] ?? 0) + (r.fightsBy[k] ?? 0); ew[k] = (ew[k] ?? 0) + (r.wins[k] ?? 0); }
}
lens.sort((a, b) => a - b);
const pct = (n: number): string => ((100 * n) / games).toFixed(1) + '%';
console.log(`games ${games}: first mover ${pct(w0)}, second ${pct(w1)}, tie ${pct(dr)}`);
console.log(`ends: wipe ${pct(wipe)}, nexus ${pct(nex)}, round cap ${pct(tmo)}`);
console.log(`rounds mean ${(rounds / games).toFixed(1)}, median ${lens[Math.floor(games / 2)]}, p90 ${lens[Math.floor(games * 0.9)]}; fights/game ${(fights / games).toFixed(1)}`);
if (parsed.powerPoints) console.log(`power points held at game end (mean per game): first mover ${((held[0] as number) / games).toFixed(2)}, second ${((held[1] as number) / games).toFixed(2)}`);
for (const e of ['fire', 'water', 'air', 'earth']) console.log(`  ${e} fight win rate ${(((ew[e] ?? 0) / (ef[e] ?? 1)) * 100).toFixed(1)}%`);
}

// Only run the simulation when executed directly, so tests can import parseBoardPaperArgs.
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
