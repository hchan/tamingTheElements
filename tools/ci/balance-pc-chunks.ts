/**
 * Seed chunks of a `balance:pc` run: how long a run is likely to take, how large a chunk may be, the finished chunks on
 * disk (`.scratch/balance/chunks/<key>/`) and their merge into the one report a single run would give. The merge adds up
 * the per-pairing counts and never averages percentages. No PC calls here (balance-pc.ts submits).
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LANES } from './pc-job';
import { aggregateTournament, type PairCounts } from '../sim/run-match-tournament';
import { toReport, type BalanceReport, type ChunkCounts, type ReportParams } from '../sim/balance';

/** The unit lane's hard limit on a job's command: a longer run is killed and returns nothing. */
export const LIMIT_SEC = LANES.unit.hardSec;
/** What a chunk aims at (15 min of the 25), leaving room for a loaded PC. */
export const TARGET_SEC = Math.floor(LIMIT_SEC * 0.6);

/**
 * Measured seconds per match, the slow end of what the repo records (there is no 2v2 PC timing, so this is an estimate):
 * 1v1: PC, `--ruleset arcade --seeds 4` = 1104 matches in 289 s from submit to result (ideas/done/balance-on-pc-1223.md).
 * 2v2: Mac under load, 17664 matches in up to 110 min (ideas/done/echo-chime-retune-sweep-2026-12-12.md; idle Mac 65 min).
 * 3v3: PC, 2026-12-27, two one-seed chunks of 276 matches took 168 and 174 s of match time (`--seeds-3v3 2`).
 * Classic has no recorded timing and takes the 1v1 (arcade) rate, far too high for it: give it --sec-per-match or auto.
 */
export const REFERENCE_SEC_PER_MATCH = { solo: 289 / 1104, team: (110 * 60) / 17664, team3: 174 / 276 } as const;

export interface Range { readonly from: number; readonly count: number }

/** Pairings of a round robin over `races`. */
export function pairCount(races: number): number {
  return (races * (races - 1)) / 2;
}

/** Chunk size in seeds that aims at TARGET_SEC (at least 1). */
export function chunkSizeFor(pairs: number, secPerMatch: number): number {
  return Math.max(1, Math.floor(TARGET_SEC / (pairs * secPerMatch)));
}

/** The first stretch of seeds no finished chunk covers, at most `size` long; undefined when all `total` are covered. */
export function nextRange(done: readonly Range[], total: number, size: number): Range | undefined {
  let from = 0;
  for (const r of [...done].sort((a, b) => a.from - b.from)) {
    if (r.from > from) return { from, count: Math.min(size, r.from - from) };
    from = Math.max(from, r.from + r.count);
  }
  return from < total ? { from, count: Math.min(size, total - from) } : undefined;
}

/** The uncovered seeds as text (`4..7, 12..15`); empty when none. */
export function missingText(done: readonly Range[], total: number): string {
  const out: string[] = [];
  const covered: Range[] = [...done];
  for (let r = nextRange(covered, total, total); r !== undefined; r = nextRange(covered, total, total)) {
    out.push(`${String(r.from)}..${String(r.from + r.count - 1)}`);
    covered.push(r);
  }
  return out.join(', ');
}

/** Chunks are only shared between runs of the same commit with the same params (seed count, seed base, forced flags). */
export function chunkKey(sha: string, params: ReportParams): string {
  return `${sha.slice(0, 12)}-${createHash('sha256').update(JSON.stringify(params)).digest('hex').slice(0, 12)}`;
}

export const chunkFile = (r: Range): string => `seeds-${String(r.from)}-${String(r.count)}.json`;
/** Left by a chunk that hit the limit: a lower bound on the time of its size, so a rerun does not submit it again. */
export const timeoutFile = (r: Range): string => `timeout-${String(r.from)}-${String(r.count)}.json`;

/** Why a chunk's counts cannot be merged into this run, else undefined. */
export function chunkProblem(c: ChunkCounts, params: ReportParams, range: Range, pairs: number): string | undefined {
  if (JSON.stringify(c.params) !== JSON.stringify(params)) return 'it was played with other params or overrides';
  if (c.from !== range.from || c.count !== range.count) return `it holds seeds ${String(c.from)}+${String(c.count)}`;
  if (!Array.isArray(c.pairs) || c.pairs.length !== pairs) return `it does not hold ${String(pairs)} pairings`;
  if (c.pairs.some((p) => p.matches !== range.count || p.winsA + p.winsB + p.draws !== p.matches)) return 'a pairing has the wrong match count';
  if (!(c.elapsedSec >= 0)) return 'it has no timing';
  return undefined;
}

/** The finished chunks in `dir`; unreadable, unfit or overlapping files are named in `bad` and count as missing. */
export function loadChunks(dir: string, params: ReportParams, pairs: number): { chunks: ChunkCounts[]; timedOut: Range[]; bad: string[] } {
  const chunks: ChunkCounts[] = [];
  const timedOut: Range[] = [];
  const bad: string[] = [];
  for (const name of existsSync(dir) ? readdirSync(dir).sort() : []) {
    const m = /^(seeds|timeout)-(\d+)-(\d+)\.json$/.exec(name);
    if (!m) continue;
    const range = { from: Number(m[2]), count: Number(m[3]) };
    if (m[1] === 'timeout') { timedOut.push(range); continue; }
    let problem: string | undefined;
    try {
      const c = JSON.parse(readFileSync(join(dir, name), 'utf8')) as ChunkCounts;
      problem = chunkProblem(c, params, range, pairs);
      if (problem === undefined && chunks.some((o) => c.from < o.from + o.count && o.from < c.from + c.count)) problem = 'it overlaps another chunk';
      if (problem === undefined) chunks.push(c);
    } catch (e) { problem = e instanceof Error ? e.message : String(e); }
    if (problem !== undefined) bad.push(`${name}: ${problem}`);
  }
  return { chunks, timedOut, bad };
}

/** The slowest rate seen: finished chunks' own timings (else `fallback`), and never below what a timed-out chunk proved. */
export function secPerMatchFrom(chunks: readonly ChunkCounts[], timedOut: readonly Range[], pairs: number, fallback: number): number {
  const measured = chunks.map((c) => c.elapsedSec / (pairs * c.count)).filter((r) => r > 0);
  const base = measured.length > 0 ? Math.max(...measured) : fallback;
  return Math.max(base, ...timedOut.map((r) => LIMIT_SEC / (pairs * r.count)));
}

/** The report `current` block of the whole run; throws unless the chunks cover every seed exactly once. */
export function mergeChunks(chunks: readonly ChunkCounts[], params: ReportParams, races: readonly string[]): BalanceReport {
  const total = params.seeds;
  const missing = missingText(chunks, total);
  const covered = chunks.reduce((n, c) => n + c.count, 0);
  if (missing !== '' || covered !== total) throw new Error(`incomplete: ${String(covered)} of ${String(total)} seeds${missing === '' ? '' : `, missing ${missing}`}`);
  const sum = new Map<string, PairCounts>();
  for (const c of chunks) {
    for (const p of c.pairs) {
      const key = `${p.a}:${p.b}`;
      const s = sum.get(key);
      sum.set(key, s === undefined ? p : {
        a: p.a, b: p.b, matches: s.matches + p.matches, winsA: s.winsA + p.winsA, winsB: s.winsB + p.winsB, draws: s.draws + p.draws,
        endReasons: { ko: s.endReasons.ko + p.endReasons.ko, timeout: s.endReasons.timeout + p.endReasons.timeout, stalemate: s.endReasons.stalemate + p.endReasons.stalemate },
      });
    }
  }
  const teamSize = 'teamSize' in params ? params.teamSize : 1;
  return toReport(aggregateTournament([...sum.values()], races, { seeds: total, teamSize }, true), params);
}
