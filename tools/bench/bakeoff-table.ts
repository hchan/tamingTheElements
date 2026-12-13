/**
 * Bake-off table builder (ideas/done/gpu-vs-mac-bakeoff.md). Pure: takes two result files
 * (one per machine, produced by whoever ran the timings) and prints job / Mac median / PC median /
 * ratio / routing. It runs nothing and knows no host. Usage:
 *   node --experimental-strip-types tools/bench/bakeoff-table.ts mac.json pc.json
 * Result file: { "machine": "mac"|"pc", "jobs": [{ "job": "sim:match", "seconds": [12.1, 12.4, 12.0] }] }
 */
import { readFileSync } from 'node:fs';

export interface MachineResult {
  machine: 'mac' | 'pc';
  jobs: { job: string; seconds: number[] }[];
}
export interface Row {
  job: string;
  mac: number | null;
  pc: number | null;
  spread: { mac: number | null; pc: number | null };
  ratio: number | null; // pc / mac; below 1 means the PC is faster
  route: 'pc' | 'mac' | 'either' | 'unmeasured';
}

/** Jobs where the PC must win by this factor to be routed there (the Mac is the default home). */
const PC_WIN_FACTOR = 1 / 1.2;
/** Within this band the machines are treated as equal. */
const TIE_BAND = 1.2;

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
const spread = (xs: number[]): number | null => (xs.length ? Math.max(...xs) - Math.min(...xs) : null);

export function routeFor(mac: number | null, pc: number | null): Row['route'] {
  if (mac === null || pc === null || mac <= 0 || pc <= 0) return 'unmeasured';
  const ratio = pc / mac;
  if (ratio <= PC_WIN_FACTOR) return 'pc';
  if (ratio >= TIE_BAND) return 'mac';
  return 'either';
}

export function buildRows(mac: MachineResult, pc: MachineResult): Row[] {
  const names = [...new Set([...mac.jobs, ...pc.jobs].map((j) => j.job))];
  const find = (r: MachineResult, job: string): number[] => r.jobs.find((j) => j.job === job)?.seconds ?? [];
  return names.map((job) => {
    const m = find(mac, job);
    const p = find(pc, job);
    const mm = median(m);
    const pm = median(p);
    return {
      job,
      mac: mm,
      pc: pm,
      spread: { mac: spread(m), pc: spread(p) },
      ratio: mm !== null && pm !== null && mm > 0 ? pm / mm : null,
      route: routeFor(mm, pm),
    };
  });
}

const f = (n: number | null): string => (n === null ? 'n/a' : n.toFixed(2));
export function formatTable(rows: Row[]): string {
  const head = '| job | Mac median s | PC median s | PC/Mac | route |\n|---|---|---|---|---|';
  const body = rows.map((r) => `| ${r.job} | ${f(r.mac)} | ${f(r.pc)} | ${f(r.ratio)} | ${r.route} |`);
  return [head, ...body].join('\n');
}

const USAGE = 'usage: bakeoff-table.ts <mac.json> <pc.json>';

function load(path: string): MachineResult {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as MachineResult;
  } catch (e) {
    console.error(`bakeoff-table: cannot read ${path}: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(2);
  }
}
if (process.argv[1]?.endsWith('bakeoff-table.ts')) {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
  } else if (args.length < 2) {
    console.error(USAGE);
    process.exit(2);
  } else {
    console.log(formatTable(buildRows(load(args[0]!), load(args[1]!))));
  }
}
