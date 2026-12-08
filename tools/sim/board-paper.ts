/**
 * Throwaway paper-prototype simulator for the strategic board (docs/FUN-DESIGN.md "2.30 Strategic board: paper prototype").
 * Not the real sim: a fight is a weighted coin flip, not a 50 Hz match. Run: `pnpm exec tsx tools/sim/board-paper.ts [games]`.
 * Own tiny seeded PRNG (this file is outside src/core, so the determinism ESLint rules do not apply, but runs are repeatable).
 */
import { pathToFileURL } from 'node:url';

type El = 'fire' | 'air' | 'earth' | 'water' | 'void';
interface Hero {
  name: string;
  el: Exclude<El, 'void'>;
  hp: number;
  speed: number;
}
const H = (name: string, el: Hero['el'], hp: number, speed: number): Hero => ({ name, el, hp, speed });
// The 24 playable heroes (src/core/data/characters.ts, 6 per element; maxHealth and speed copied).
export const ROSTER: Hero[] = [
  H('fiara', 'fire', 130, 7), H('lavax', 'fire', 100, 6), H('sindarosa', 'fire', 100, 7),
  H('kindrel', 'fire', 85, 8), H('brazgor', 'fire', 150, 5), H('ouroth', 'fire', 130, 6),
  H('curomo', 'water', 100, 6), H('ishimi', 'water', 100, 7), H('morblass', 'water', 100, 7),
  H('nykra', 'water', 100, 7), H('glimmaw', 'water', 95, 6), H('abyssor', 'water', 140, 4),
  H('cyclonius', 'air', 100, 7), H('echo', 'air', 100, 6), H('wispera', 'air', 100, 5),
  H('hyalia', 'air', 99, 5), H('zephra', 'air', 75, 8), H('vortigal', 'air', 115, 7),
  H('pax', 'earth', 150, 5), H('rokcore', 'earth', 120, 7), H('treenoc', 'earth', 90, 6),
  H('quarrak', 'earth', 140, 4), H('durrok', 'earth', 120, 7), H('umbrel', 'earth', 100, 5),
];
const BEATS: Record<string, string> = { water: 'fire', earth: 'water', air: 'earth', fire: 'air' };
const N = 9;
const BAND: El[] = ['earth', 'water', 'air', 'fire', 'void']; // outer ring to centre
const ringOf = (x: number, y: number): number => Math.min(x, y, N - 1 - x, N - 1 - y);
const stageAt = (x: number, y: number): El => BAND[ringOf(x, y)] as El;
const MAX_ROUNDS = 60;
const NEXUS_HOLD = 3;

let seed = 1;
const rnd = (): number => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)] as T;

interface Piece {
  h: Hero;
  hp: number;
  side: 0 | 1;
  x: number;
  y: number;
}

function winProb(a: Piece, d: Piece, stage: El): number {
  const score = (p: Piece, o: Piece): number =>
    p.hp + (p.h.el === stage ? 40 : 0) + (BEATS[p.h.el] === o.h.el ? 30 : 0) - (BEATS[o.h.el] === p.h.el ? 30 : 0);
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
}

function game(): Result {
  // Draft: alternate picks from the 24, 8 each, at least 1 of every element enforced by 2-per-element cap.
  const pool = [...ROSTER];
  const teams: Hero[][] = [[], []];
  const cnt = [{} as Record<string, number>, {} as Record<string, number>];
  for (let i = 0; i < 16; i++) {
    const s = i % 2;
    const ok = pool.filter((h) => (cnt[s]![h.el] ?? 0) < 2);
    const h = pick(ok);
    pool.splice(pool.indexOf(h), 1);
    teams[s]!.push(h);
    cnt[s]![h.el] = (cnt[s]![h.el] ?? 0) + 1;
  }
  const pieces: Piece[] = [];
  for (const s of [0, 1] as const) {
    teams[s]!.forEach((h, i) => {
      const x = i < 8 ? (i % 8) + 0 : 0;
      pieces.push({ h, hp: h.hp, side: s, x, y: s === 0 ? 0 : N - 1 });
    });
  }
  // Rows 0 and 8, columns 0..7 plus column 8 skipped: spread 8 pieces over 9 columns leaving centre column empty.
  for (const s of [0, 1] as const) {
    pieces.filter((p) => p.side === s).forEach((p, i) => (p.x = i < 4 ? i : i + 1));
  }
  const at = (x: number, y: number): Piece | undefined => pieces.find((p) => p.x === x && p.y === y);
  const res: Result = { winner: -1, rounds: 0, fights: 0, wins: {}, fightsBy: {}, by: 'draw' };
  const hold = [0, 0];
  let turn: 0 | 1 = 0;
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    res.rounds = round;
    for (let t = 0; t < 2; t++, turn = (1 - turn) as 0 | 1) {
      const mine = pieces.filter((p) => p.side === turn);
      // Heal: a piece standing on its own element recovers 10% of max HP.
      for (const p of mine) if (stageAt(p.x, p.y) === p.h.el) p.hp = Math.min(p.h.hp, p.hp + Math.ceil(p.h.hp / 10));
      // Generate moves: reach = speed bands, no jumping (plain flood fill over empty squares).
      interface Mv { p: Piece; x: number; y: number; target?: Piece }
      const moves: Mv[] = [];
      for (const p of mine) {
        const reach = p.h.speed >= 7 ? 3 : p.h.speed <= 4 ? 1 : 2;
        const seen = new Set<number>([p.x * N + p.y]);
        let frontier: Array<[number, number]> = [[p.x, p.y]];
        for (let step = 0; step < reach; step++) {
          const next: Array<[number, number]> = [];
          for (const [cx, cy] of frontier) {
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
              const nx = cx + dx, ny = cy + dy;
              if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= N || ny >= N || seen.has(nx * N + ny)) continue;
              seen.add(nx * N + ny);
              const o = at(nx, ny);
              if (!o) { moves.push({ p, x: nx, y: ny }); next.push([nx, ny]); }
              else if (o.side !== p.side) moves.push({ p, x: nx, y: ny, target: o });
            }
          }
          frontier = next;
        }
      }
      if (!moves.length) continue;
      // Greedy AI: best fight with win prob >= 0.55; else step toward the Nexus (own pieces) or nearest enemy.
      const fights = moves.filter((m) => m.target);
      let best: Mv | undefined;
      let bp = 0.55;
      for (const m of fights) {
        const pr = winProb(m.p, m.target as Piece, stageAt(m.x, m.y));
        if (pr >= bp) { bp = pr; best = m; }
      }
      if (!best) {
        const safe = moves.filter((m) => !m.target);
        const score = (m: Mv): number => {
          const dc = Math.max(Math.abs(m.x - 4), Math.abs(m.y - 4));
          const own = stageAt(m.x, m.y) === m.p.h.el ? 1 : 0;
          return -dc + own * 0.5 + rnd();
        };
        // Only the healthiest piece walks to the Nexus; the rest move randomly-ish toward the centre.
        best = safe.sort((a, b) => score(b) - score(a))[0] ?? pick(moves);
      }
      if (best.target) {
        const a = best.p, d = best.target;
        const stage = stageAt(best.x, best.y);
        const aWins = rnd() < winProb(a, d, stage);
        const [w, l] = aWins ? [a, d] : [d, a];
        res.fights++;
        res.fightsBy[w.h.el] = (res.fightsBy[w.h.el] ?? 0) + 1;
        res.fightsBy[l.h.el] = (res.fightsBy[l.h.el] ?? 0) + 1;
        res.wins[w.h.el] = (res.wins[w.h.el] ?? 0) + 1;
        w.hp = Math.max(1, w.hp - Math.floor(l.h.hp / 2));
        pieces.splice(pieces.indexOf(l), 1);
        if (aWins) { a.x = best.x; a.y = best.y; }
      } else {
        best.p.x = best.x;
        best.p.y = best.y;
      }
      for (const s of [0, 1] as const) {
        if (!pieces.some((p) => p.side === s)) { res.winner = (1 - s) as 0 | 1; res.by = 'wipe'; return res; }
      }
      const occ = at(4, 4);
      for (const s of [0, 1]) hold[s] = occ && occ.side === s && s === turn ? (hold[s] ?? 0) + 1 : occ && occ.side === s ? hold[s] ?? 0 : 0;
      for (const s of [0, 1] as const) {
        if ((hold[s] ?? 0) >= NEXUS_HOLD) { res.winner = s; res.by = 'nexus'; return res; }
      }
    }
  }
  const sc = [0, 1].map((s) => pieces.filter((p) => p.side === s).reduce((n, p) => n + p.hp, 0));
  res.winner = sc[0]! === sc[1]! ? -1 : sc[0]! > sc[1]! ? 0 : 1;
  return res;
}

const DEFAULT_GAMES = 2000;
/** Parse `[games]` (argv = process.argv.slice(2)): digits only, a positive safe integer. */
export function parseBoardPaperArgs(argv: readonly string[]): { games: number } | { error: string } {
  const raw = argv[0];
  if (raw === undefined) return { games: DEFAULT_GAMES };
  const n = /^[0-9]+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(n) || n < 1) {
    return { error: `board-paper: invalid argument games ${JSON.stringify(raw)}: expected a positive integer (digits only).\nusage: tsx tools/sim/board-paper.ts [games]  (default ${DEFAULT_GAMES})` };
  }
  return { games: n };
}

function main(): void {
const parsed = parseBoardPaperArgs(process.argv.slice(2));
if ('error' in parsed) {
  console.error(parsed.error);
  process.exit(2);
}
const games = parsed.games;
let w0 = 0, w1 = 0, dr = 0, wipe = 0, nex = 0, tmo = 0, rounds = 0, fights = 0;
const ew: Record<string, number> = {}, ef: Record<string, number> = {};
const lens: number[] = [];
for (let g = 0; g < games; g++) {
  seed = g + 1;
  const r = game();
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
for (const e of ['fire', 'water', 'air', 'earth']) console.log(`  ${e} fight win rate ${(((ew[e] ?? 0) / (ef[e] ?? 1)) * 100).toFixed(1)}%`);
}

// Only run the simulation when executed directly, so tests can import ROSTER.
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
