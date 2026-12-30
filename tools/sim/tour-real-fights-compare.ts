// Compares two `tour-real-fights-cli` result files (the same fights on two commits), one row per player and Tour stage, or per
// player for Survival. Read-only. Run: `pnpm exec tsx tools/sim/tour-real-fights-compare.ts before.json after.json` (each may be a comma-separated list of parts).
// The 95 % range of a win-rate difference is a bootstrap over teams (Survival: over runs), since fights of one team are alike.
import { readFileSync } from 'node:fs';

interface Row {
  readonly mode: string;
  readonly player: string;
  readonly stage?: number;
  readonly team?: number;
  readonly lead?: string;
  readonly seed: number;
  readonly round?: number;
  readonly outcome: string;
  readonly ticks: number;
  readonly rounds: number;
  readonly timeOvers: number;
  readonly quietTicks: number;
}

const refuse = (why: string): never => {
  console.error(`usage: tour-real-fights-compare before.json after.json; ${why}`);
  process.exit(2);
};
function loadPart(file: string): Row[] {
  let rows: unknown;
  try {
    rows = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return refuse(`cannot read "${file}": ${(e as Error).message}`);
  }
  return Array.isArray(rows) ? (rows as Row[]) : refuse(`"${file}" is not a list of rows`);
}
const load = (files: string): Row[] => files.split(',').flatMap(loadPart);
const [beforeFile, afterFile, ...extra] = process.argv.slice(2);
if (beforeFile === undefined || afterFile === undefined || extra.length > 0) {
  refuse('expected two files');
}
const before = load(beforeFile as string);
const after = load(afterFile as string);
if (!after.some((r) => r.mode === 'tour' || r.mode === 'survival')) refuse('no tour or survival rows in the after file');

const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
const median = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const sec = (ticks: number): string => String(Math.round(ticks / 50));

/** 2.5 and 97.5 % points of the mean of `diffs` (one value per cluster), 4000 resamples with a fixed generator. */
function range(diffs: readonly number[]): [number, number] {
  let s = 1;
  const rand = (): number => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const means = Array.from({ length: 4000 }, () => sum(diffs.map(() => diffs[Math.floor(rand() * diffs.length)] ?? 0)) / diffs.length).sort((a, b) => a - b);
  return [means[100] ?? 0, means[3899] ?? 0];
}

/** The range as `[lo,hi]`; `n/a` when the two files share no team or run. */
const shown = (diffs: readonly number[], scale: number, digits: number): string =>
  diffs.length === 0 ? 'n/a' : `[${range(diffs).map((x) => (scale * x).toFixed(digits)).join(',')}]`;

const shape = (rows: readonly Row[]): string => {
  const over = rows.filter((r) => r.timeOvers > 0).length;
  const bad = `${String(rows.filter((r) => r.outcome === 'draw').length)}/${String(rows.filter((r) => r.outcome === 'stuck').length)}`;
  return `sec med=${sec(median(rows.map((r) => r.ticks)))} max=${sec(Math.max(...rows.map((r) => r.ticks)))} timeOverPerRound=${(sum(rows.map((r) => r.timeOvers)) / Math.max(1, sum(rows.map((r) => r.rounds)))).toFixed(2)} fightsWithTimeOver=${String(over)} draw/stuck=${bad} quietMax=${sec(Math.max(...rows.map((r) => r.quietTicks)))}`;
};

function tourTable(): void {
  const keys = [...new Set(after.filter((r) => r.mode === 'tour').map((r) => `${r.player} ${String(r.stage)}`))];
  for (const key of keys) {
    const pick = (rows: readonly Row[]): Row[] => rows.filter((r) => r.mode === 'tour' && `${r.player} ${String(r.stage)}` === key);
    const a = pick(before);
    const b = pick(after);
    if (a.length === 0) {
      console.log(`${key} | after only n=${String(b.length)} win=${String(b.filter((r) => r.outcome === 'win').length)} | ${shape(b)}`);
      continue;
    }
    const won = (rows: readonly Row[], team: number): number => rows.filter((r) => r.team === team && r.outcome === 'win').length / Math.max(1, rows.filter((r) => r.team === team).length);
    const had = new Set(a.map((r) => r.team ?? 0));
    const teams = [...new Set(b.map((r) => r.team ?? 0))].filter((t) => had.has(t));
    const diff = shown(teams.map((t) => won(b, t) - won(a, t)), 100, 0);
    console.log(`${key} | win ${String(a.filter((r) => r.outcome === 'win').length)}/${String(a.length)} -> ${String(b.filter((r) => r.outcome === 'win').length)}/${String(b.length)} diff95=${diff}${teams.length === 0 ? '' : 'pt'}\n    before ${shape(a)}\n    after  ${shape(b)}`);
  }
}

function survivalTable(): void {
  const players = [...new Set(after.filter((r) => r.mode === 'survival').map((r) => r.player))];
  for (const player of players) {
    const runs = (rows: readonly Row[]): Map<string, number> => {
      const out = new Map<string, number>();
      for (const r of rows.filter((x) => x.mode === 'survival' && x.player === player)) {
        const run = `${String(r.lead)} ${String(r.seed)}`;
        out.set(run, (out.get(run) ?? 0) + (r.outcome === 'win' ? 1 : 0));
      }
      return out;
    };
    const a = runs(before);
    const b = runs(after);
    const line = (m: Map<string, number>): string => {
      const w = [...m.values()].sort((x, y) => x - y);
      return `runs=${String(w.length)} wins mean=${(sum(w) / w.length).toFixed(1)} q1=${String(w[w.length >> 2])} med=${String(median(w))} q3=${String(w[(3 * w.length) >> 2])} min=${String(w[0])} max=${String(w[w.length - 1])} at40=${String(w.filter((x) => x >= 40).length)}`;
    };
    const diffs = [...b].filter(([k]) => a.has(k)).map(([k, wins]) => wins - (a.get(k) ?? 0));
    const fights = (rows: readonly Row[]): Row[] => rows.filter((x) => x.mode === 'survival' && x.player === player);
    if (a.size === 0) {
      console.log(`survival ${player} | after only ${line(b)} | ${shape(fights(after))}`);
      continue;
    }
    console.log(`survival ${player} | meanDiff95=${shown(diffs, 1, 1)} wins\n    before ${line(a)} | ${shape(fights(before))}\n    after  ${line(b)} | ${shape(fights(after))}`);
  }
}

tourTable();
survivalTable();
