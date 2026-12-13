// Reads the JSON that tools/sim/ai-measure.sh wrote and prints what the AI-variety work is judged on: stalemates, per-hero win
// spread, who stalls most, and whether Classic moved. Usage: pnpm ai:summary <dir> [<other dir>]  (two dirs: before / after)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export interface Pair { a: string; b: string; endReasons: { ko: number; timeout: number; stalemate: number }; meanTicks: number; matches: number }
export interface Rank { race: string; winRate: number }
export interface Tournament { matches: number; ranking: Rank[]; pairs: Pair[] }

const FILES = ['arcade-hard-full', 'arcade-normal-full', 'arcade-easy-full', '2v2-hard'] as const;

/** undefined only when the file does not exist; a corrupt or unreadable file throws (it must not look like a missing one). */
export function load(dir: string, name: string): Tournament | undefined {
  const file = join(dir, `${name}.json`);
  try {
    const j = JSON.parse(readFileSync(file, 'utf8')) as { tournament?: Tournament } & Tournament;
    return j.tournament ?? j;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw new Error(`unreadable ${file}: ${(e as Error).message}`, { cause: e });
  }
}

/** Like load, but a corrupt file is warned about on stderr, sets exit code 2 and yields 'unreadable'. */
function loadSafe(dir: string, name: string): Tournament | undefined | 'unreadable' {
  try {
    return load(dir, name);
  } catch (e) {
    console.error(`warning: ${(e as Error).message}`);
    process.exitCode = 2;
    return 'unreadable';
  }
}

export function describe(t: Tournament): string {
  const stale = t.pairs.reduce((n, p) => n + p.endReasons.stalemate, 0);
  const timeout = t.pairs.reduce((n, p) => n + p.endReasons.timeout, 0);
  const rates = t.ranking.map((r) => r.winRate * 100);
  const spread = rates.length > 0 ? Math.round(Math.max(...rates) - Math.min(...rates)) : 0;
  const inv = new Map<string, number>();
  for (const p of t.pairs) {
    for (const r of [p.a, p.b]) inv.set(r, (inv.get(r) ?? 0) + p.endReasons.stalemate);
  }
  const top = [...inv].filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([r, n]) => `${r}:${String(n)}`).join(' ');
  const meanSec = Math.round(t.pairs.reduce((n, p) => n + p.meanTicks * p.matches, 0) / Math.max(1, t.matches) / 50);
  return `${String(t.matches)} matches, stalemates ${String(stale)}, timeouts ${String(timeout)}, win spread ${String(spread)}pp, mean ${String(meanSec)}s; stall involvement ${top === '' ? 'none' : top}`;
}

function classicSig(dir: string): string {
  const out: string[] = [];
  for (const f of ['classic-s2', 'classic-s6']) {
    const t = load(dir, f);
    out.push(t === undefined ? 'missing' : JSON.stringify(t.pairs.map((p) => [p.a, p.b, p.endReasons, p.meanTicks])));
  }
  return out.join('|');
}

/** 'true' / 'false' when all four classic files loaded, else `n/a (<file> missing in <dir>)`: nothing was compared. */
export function classicVerdict(x: string, y: string): string {
  for (const dir of [x, y]) {
    for (const f of ['classic-s2', 'classic-s6']) {
      const t = loadSafe(dir, f);
      if (t === 'unreadable') return `n/a (${f} unreadable in ${dir})`;
      if (t === undefined) return `n/a (${f} missing in ${dir})`;
    }
  }
  return String(classicSig(x) === classicSig(y));
}

function main(): void {
  const args = process.argv.slice(2);
  const usage = 'usage: ai:summary <dir> [<other dir>]';
  if (args.includes('--help')) {
    console.log(usage);
    return;
  }
  const flag = args.find((a) => a.startsWith('--'));
  if (flag !== undefined) {
    console.error(`unknown option ${flag}\n${usage}`);
    process.exit(2);
  }
  const dirs = args;
  if (dirs.length === 0) {
    console.error(usage);
    process.exit(2);
  }
  const absent = dirs.find((d) => !existsSync(d));
  if (absent !== undefined) {
    console.error(`no such folder: ${absent}`);
    process.exit(2);
  }
  for (const dir of dirs) {
    console.log(`== ${dir}`);
    for (const f of FILES) {
      const t = loadSafe(dir, f);
      console.log(`${f.padEnd(20)} ${t === undefined ? 'missing' : t === 'unreadable' ? 'unreadable' : describe(t)}`);
    }
  }
  if (dirs.length === 2) {
    const [x, y] = dirs as [string, string];
    console.log(`Classic (s2 + s6) identical between the two: ${classicVerdict(x, y)}`);
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) main();
