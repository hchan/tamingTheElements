// Flake ledger: merges `e2e-flake.ts --summary-json` outputs into per-test {runs, passes, lastRun, p90Ms}, kept in
// tools/ci/flake-ledger.json (committed, small). `tsx tools/ci/flake-ledger.ts merge <summary.json...>` updates it.
// Pure functions are exported; only main() touches the disk and the clock. Used by flake-hunt.ts to pick slices.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { recordAndFile } from './flake-idea';

export interface SummaryRow {
  key: string;
  runs: number;
  passes: number;
  p90Ms: number;
}
export interface LedgerEntry {
  runs: number;
  passes: number;
  lastRun: string;
  p90Ms: number;
}
export type Ledger = Record<string, LedgerEntry>;

export const LEDGER_PATH = 'tools/ci/flake-ledger.json';

/** Adds summary rows to a ledger (returns a new one): runs and passes accumulate, lastRun is `now`, p90Ms is the latest non-zero value. */
export function mergeSummary(ledger: Ledger, rows: readonly SummaryRow[], now: string): Ledger {
  const out: Ledger = { ...ledger };
  for (const r of rows) {
    if (r.runs <= 0) continue;
    const prev = out[r.key];
    out[r.key] = {
      runs: (prev?.runs ?? 0) + r.runs,
      passes: (prev?.passes ?? 0) + r.passes,
      lastRun: now,
      p90Ms: r.p90Ms > 0 ? r.p90Ms : (prev?.p90Ms ?? 0),
    };
  }
  return out;
}

/** The spec file of a ledger key (`file: title`). */
export function specOf(key: string): string {
  const i = key.indexOf(': ');
  return i < 0 ? key : key.slice(0, i);
}

export interface SpecStat {
  spec: string;
  runs: number;
  passes: number;
  p90Ms: number;
}

/** Per-spec-file roll-up: runs and passes summed, p90Ms the sum of the tests' p90 (one pass over the file). */
export function rollUp(ledger: Ledger): SpecStat[] {
  const m = new Map<string, SpecStat>();
  for (const [key, e] of Object.entries(ledger)) {
    const spec = specOf(key);
    const s = m.get(spec) ?? { spec, runs: 0, passes: 0, p90Ms: 0 };
    s.runs += e.runs;
    s.passes += e.passes;
    s.p90Ms += e.p90Ms;
    m.set(spec, s);
  }
  return [...m.values()];
}

export type LedgerRead = { ok: true; ledger: Ledger } | { ok: false; error: string };

/** Reads the ledger file ({} when absent). A torn or unreadable file is an error result naming the path; callers must never overwrite it. */
export function readLedger(path: string): LedgerRead {
  if (!existsSync(path)) return { ok: true, ledger: {} };
  try {
    return { ok: true, ledger: JSON.parse(readFileSync(path, 'utf8')) as Ledger };
  } catch (e) {
    return { ok: false, error: `flake-ledger: ${path} unreadable (${(e as Error).message})` };
  }
}

const USAGE ='usage: flake-ledger.ts merge <summary.json...>';

export function main(argv: readonly string[]): number {
  const [cmd, ...files] = argv;
  if (cmd === '--help' || cmd === '-h') {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }
  if (cmd !== 'merge' || files.length === 0) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }
  const read = readLedger(LEDGER_PATH);
  if (!read.ok) {
    process.stderr.write(`${read.error}\n`);
    return 2;
  }
  let ledger: Ledger = read.ledger;
  const now = new Date().toISOString();
  const night: SpecStat[] = [];
  const summaries: SummaryRow[][] = [];
  for (const f of files) {
    try {
      summaries.push(JSON.parse(readFileSync(f, 'utf8')) as SummaryRow[]);
    } catch (e) {
      process.stderr.write(`flake-ledger: ${f} unreadable (${(e as Error).message})\n`);
      return 2;
    }
  }
  for (const rows of summaries) {
    ledger = mergeSummary(ledger, rows, now);
    night.push(...rollUp(mergeSummary({}, rows, now)));
  }
  const sorted = Object.fromEntries(Object.entries(ledger).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(LEDGER_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
  process.stdout.write(`ledger: ${String(Object.keys(sorted).length)} tests\n`);
  for (const f of recordAndFile(rollUp(Object.fromEntries(night.map((s) => [s.spec, { runs: s.runs, passes: s.passes, lastRun: now, p90Ms: s.p90Ms }]))), now)) process.stdout.write(`filed ${f}\n`);
  return 0;
}

if (process.argv[1]?.endsWith('flake-ledger.ts')) process.exit(main(process.argv.slice(2)));
