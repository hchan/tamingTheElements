/**
 * Read-only parity check and tail for the single run ledger (runs.jsonl) against the old tte-gate files
 * (pc-runs.jsonl, nightly-history.jsonl) while the writers dual-write. Never writes to tte-gate.
 * `runs:verify [--since ISO] [--json] [--dir D]` exits 0 clean, 1 mismatches, 2 ledger missing or empty.
 * `runs:tail [--n 20] [--kind K] [--machine M] [--dir D]` prints recent folded runs.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { flagValue, intFlagValue } from './flag-arg';
import { localStamp, osOffsetMin } from './pc-greens';
import { foldRuns, nightlyHistory, readRuns, type FoldedRun } from './run-ledger';
import { readJsonl, tornLine, verifyFiles } from './run-ledger-verify-files';

export interface Mismatch { source: string; runId: string; problem: string; line?: string }

function jsonl(path: string, file: string, skips: string[]): Record<string, unknown>[] {
  if (!existsSync(path)) return [];
  const { rows, torn } = readJsonl(path);
  const t = tornLine(file, torn);
  if (t) skips.push(t);
  return rows;
}
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const sha7 = (s: string): string => s.slice(0, 7);

/** Mismatches between the ledger and the old files for old rows at or after `since` (ISO; default: the first ledger row). */
export function verify(dir: string, since?: string): { status: 'empty' | 'ok'; since: string; mismatches: Mismatch[]; skips: string[] } {
  const rows = readRuns(dir, { months: 2 });
  if (rows.length === 0) return { status: 'empty', since: '', mismatches: [], skips: [] };
  const from = since ?? rows.map((r) => r.startedAt).sort()[0] ?? '';
  const runs = foldRuns(rows);
  const byId = new Map(runs.map((r) => [r.runId, r]));
  const out: Mismatch[] = [];
  const skips: string[] = [];
  for (const o of jsonl(join(dir, 'pc-runs.jsonl'), 'pc-runs.jsonl', skips)) {
    const id = str(o.runId);
    if (!id || str(o.finishedAt) < from) continue;
    const l = byId.get(id);
    if (!l) out.push({ source: 'pc-runs', runId: id, problem: 'missing in ledger' });
    else if (l.verdict !== str(o.verdict)) out.push({ source: 'pc-runs', runId: id, problem: `verdict ${str(o.verdict)} != ledger ${String(l.verdict)}` });
    else if (l.sha !== str(o.sha)) out.push({ source: 'pc-runs', runId: id, problem: `sha ${sha7(str(o.sha))} != ledger ${sha7(l.sha)}` });
  }
  const proj = new Map(nightlyHistory(runs).map((r) => [str(r.rawId), r]));
  for (const o of jsonl(join(dir, 'nightly-history.jsonl'), 'nightly-history.jsonl', skips)) {
    const id = str(o.rawId);
    if (!id || (str(o.startedAt) || str(o.finishedAt)) < from) continue;
    const l = proj.get(id);
    if (!l) out.push({ source: 'nightly-history', runId: id, problem: 'missing in ledger' });
    else if (l.state !== str(o.state)) out.push({ source: 'nightly-history', runId: id, problem: `state ${str(o.state)} != ledger ${str(l.state)}` });
    else if (l.sha !== str(o.sha)) out.push({ source: 'nightly-history', runId: id, problem: `sha ${sha7(str(o.sha))} != ledger ${sha7(str(l.sha))}` });
  }
  const files = verifyFiles(dir, runs, from);
  for (const line of files.mismatches) out.push({ source: 'files', runId: '', problem: '', line });
  return { status: 'ok', since: from, mismatches: out, skips: [...skips, ...files.skips] };
}

const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const local = (iso: string, offsetMin: number): string => (Number.isNaN(new Date(iso).getTime()) ? iso.padEnd(16) : localStamp(iso, offsetMin));

/** Newest `n` folded runs (optionally filtered), oldest first, as table lines. */
export function tail(dir: string, opts: { n?: number; kind?: string; machine?: string; offsetMin?: number } = {}): string[] {
  let runs: FoldedRun[] = foldRuns(readRuns(dir, { months: 2 }));
  if (opts.kind) runs = runs.filter((r) => r.kind === opts.kind);
  if (opts.machine) runs = runs.filter((r) => r.machine === opts.machine);
  return runs.slice(-(opts.n ?? 20)).map((r) =>
    [local(r.endedAt ?? r.startedAt, opts.offsetMin ?? 0), r.kind.padEnd(8), (r.lane ?? '-').padEnd(12), r.machine, sha7(r.sha), (r.verdict ?? 'pending').padEnd(9), clip(r.reason ?? '', 60)].join('  '));
}

/** CLI body; returns the exit code. */
export function main(cmd: string, argv: readonly string[], dir: string, print: (s: string) => void = console.log): number {
  if (cmd === 'tail') {
    const hasN = argv.includes('--n') || argv.some((a) => a.startsWith('--n='));
    const n = hasN ? intFlagValue(argv, '--n') : 20;
    if (!Number.isSafeInteger(n) || n < 1) {
      console.error('usage: runs:tail [--n <integer >= 1>] [--kind K] [--machine M] [--dir D]');
      return 2;
    }
    for (const l of tail(dir, { n, kind: flagValue(argv, '--kind'), machine: flagValue(argv, '--machine'), offsetMin: osOffsetMin(new Date()) })) print(l);
    return 0;
  }
  const r = verify(dir, flagValue(argv, '--since'));
  if (argv.includes('--json')) print(JSON.stringify(r));
  else if (r.status === 'empty') print('runs:verify: run ledger missing or empty');
  else {
    for (const s of r.skips) print(`SKIP ${s}`);
    for (const m of r.mismatches) print(m.line ?? `MISMATCH ${m.source} ${m.runId}: ${m.problem}`);
    print(`runs:verify: ${String(r.mismatches.length)} mismatch(es) since ${r.since}`);
  }
  return r.status === 'empty' ? 2 : r.mismatches.length > 0 ? 1 : 0;
}

if (process.argv[1]?.endsWith('run-ledger-verify.ts')) {
  const argv = process.argv.slice(3);
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  process.exit(main(process.argv[2] === 'tail' ? 'tail' : 'verify', argv, flagValue(argv, '--dir') ?? join(common, 'tte-gate')));
}
