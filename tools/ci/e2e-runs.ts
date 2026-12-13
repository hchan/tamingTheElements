/** `pnpm e2e:runs [--n 24] [--json]`: the last N nightly e2e runs from nightly-history.jsonl (read-only), newest first. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { intFlagValue } from './flag-arg';
import { localStamp as osStamp, osOffsetMin } from './pc-greens';
import { ledgerPath, readLedger } from './pc-run-ledger';
import { HOUR_MS, pad2 } from './time-units';

export const DEFAULT_N = 24;

export interface E2eRun {
  sha: string;
  subject: string;
  state: string;
  startedAt: string;
  finishedAt: string;
  durationSec: number | null;
  /** true when durationSec is the recorded run time (durationMs); false when it is collect minus start (the collect time, not the run's end). */
  durationRecorded: boolean;
  failed: number;
  flaky: number;
  unrecorded: number;
  machine: string;
  behind: number | null;
  pcGreen: boolean;
  reason: string;
}

export interface E2eReport {
  runs: E2eRun[];
  newestAgeH: number | null;
  consecutiveNonPass: number;
  newestNotRunReason: string | null;
  /** history lines that are torn JSON, non-object or lack a usable startedAt; each is also an `unreadable` row. */
  corrupt: number;
  /** 1-based history line numbers behind the `unreadable` rows. */
  badLines: number[];
  /** set when the history file could not be read or a git command failed; the CLI then exits 1. */
  error?: string;
}

export interface RunCtx {
  subject?: (sha: string) => string;
  behind?: (sha: string) => number | null;
  pcGreens?: ReadonlySet<string>;
}

interface Raw { state: string; sha: string; rawId: string; startedAt: string; finishedAt: string; durationMs: number | null; ranOn: string; failed: number; flaky: number; unrecorded: number; reason: string }

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const len = (v: unknown): number => (Array.isArray(v) ? v.length : 0);

/** Parse history lines; corrupt or non-object lines are skipped. A later line with the same non-empty rawId replaces the earlier one. */
export function parseHistory(lines: readonly string[]): Raw[] {
  return parseHistoryCounted(lines).rows;
}

/** A history line that could not be used: its 1-based number and the startedAt of the last good row before it (file order is time order). */
export interface BadLine { line: number; after: string }

/** Like parseHistory, and also lists the skipped lines (torn, non-object, or no usable startedAt); blank lines are not corrupt. */
export function parseHistoryCounted(lines: readonly string[]): { rows: Raw[]; corrupt: number; bad: BadLine[] } {
  const out: Raw[] = [];
  const bad: BadLine[] = [];
  let lastGood = '';
  for (const [idx, l] of lines.entries()) {
    if (l.trim() === '') continue;
    const skip = (): void => { bad.push({ line: idx + 1, after: lastGood }); };
    try {
      const s = JSON.parse(l) as Record<string, unknown> | null;
      if (s === null || typeof s !== 'object' || Array.isArray(s)) { skip(); continue; }
      const r: Raw = { state: str(s['state']) || '?', sha: str(s['sha']), rawId: str(s['rawId']), startedAt: str(s['startedAt']), finishedAt: str(s['finishedAt']), durationMs: typeof s['durationMs'] === 'number' && Number.isFinite(s['durationMs']) && s['durationMs'] >= 0 ? s['durationMs'] : null, ranOn: str(s['ranOn']), failed: len(s['failed']), flaky: len(s['flaky']), unrecorded: len(s['unrecorded']), reason: str(s['reason']) };
      if (!Number.isFinite(Date.parse(r.startedAt))) { skip(); continue; }
      lastGood = r.startedAt;
      const at = r.rawId === '' ? -1 : out.findIndex((o) => o.rawId === r.rawId);
      if (at >= 0) out[at] = r; else out.push(r);
    } catch { skip(); }
  }
  return { rows: out, corrupt: bad.length, bad };
}

export function runsFrom(lines: readonly string[], now: Date, n: number = DEFAULT_N, ctx: RunCtx = {}): E2eReport {
  const t = (s: string): number => Date.parse(s);
  const parsed = parseHistoryCounted(lines);
  const unreadable: Raw[] = parsed.bad.map((b) => ({ state: 'unreadable', sha: '', rawId: '', startedAt: b.after, finishedAt: '', durationMs: null, ranOn: '', failed: 0, flaky: 0, unrecorded: 0, reason: `history line ${String(b.line)} unreadable` }));
  // An unreadable row sorts just after the good row before it in the file; one with no earlier good row sorts oldest.
  const key = (r: Raw): number => (r.state === 'unreadable' ? (Number.isFinite(t(r.startedAt)) ? t(r.startedAt) + 0.5 : -Infinity) : t(r.startedAt));
  const all = [...parsed.rows, ...unreadable].sort((a, b) => key(b) - key(a));
  const runs: E2eRun[] = all.slice(0, Math.max(0, n)).map((r) => ({
    sha: r.sha.slice(0, 7),
    subject: r.sha === '' ? '' : (ctx.subject?.(r.sha) ?? ''),
    state: r.state,
    startedAt: r.startedAt,
    finishedAt: r.finishedAt,
    durationSec: r.durationMs !== null ? Math.round(r.durationMs / 1000) : Number.isFinite(t(r.finishedAt)) ? Math.max(0, Math.round((t(r.finishedAt) - t(r.startedAt)) / 1000)) : null,
    durationRecorded: r.durationMs !== null,
    failed: r.failed,
    flaky: r.flaky,
    unrecorded: r.unrecorded,
    machine: r.ranOn === '' ? '?' : r.ranOn,
    behind: r.sha === '' ? null : (ctx.behind?.(r.sha) ?? null),
    pcGreen: ctx.pcGreens?.has(r.sha) ?? false,
    reason: r.reason,
  }));
  let consecutive = 0;
  for (const r of all) { if (r.state === 'pass') break; consecutive++; }
  const newest = all.find((r) => r.state !== 'unreadable') ?? all[0];
  const nr = all.find((r) => r.state === 'not-run');
  return {
    runs,
    newestAgeH: newest && Number.isFinite(t(newest.startedAt)) ? Math.round(((now.getTime() - t(newest.startedAt)) / HOUR_MS) * 10) / 10 : null,
    consecutiveNonPass: consecutive,
    newestNotRunReason: nr ? nr.reason : null,
    corrupt: parsed.corrupt,
    badLines: parsed.bad.map((b) => b.line),
  };
}

/** OS-local stamp (`offsetMin` = OS minus Node clock, `osOffsetMin`); '-' for an unparsable time. */
export const localStamp = (iso: string, offsetMin = 0): string => (Number.isFinite(new Date(iso).getTime()) ? osStamp(iso, offsetMin) : '-');
/** h:mm; a `~` prefix marks the fallback (collect time minus start), which is not the run time. */
const dur = (s: number | null, recorded: boolean): string => {
  if (s === null) return '-';
  const m = Math.floor(s / 60);
  return `${recorded ? '' : '~'}${String(Math.floor(m / 60))}:${pad2(m % 60)}`;
};

export function tableText(rep: E2eReport, offsetMin = 0): string {
  const head = ['#', 'commit', 'started', 'completed', 'duration', 'state', 'failed', 'flaky', 'unrec', 'machine', 'behind', 'pc green'];
  const body = rep.runs.map((g, i) => [String(i + 1), `${g.sha === '' ? '?' : g.sha} ${g.subject.length > 50 ? `${g.subject.slice(0, 49)}~` : g.subject}`.trimEnd(), localStamp(g.startedAt, offsetMin), localStamp(g.finishedAt, offsetMin), dur(g.durationSec, g.durationRecorded), g.state, String(g.failed), String(g.flaky), String(g.unrecorded), g.machine, g.behind === null ? '?' : String(g.behind), g.pcGreen ? 'yes' : '']);
  const w = head.map((h, c) => Math.max(h.length, ...body.map((r) => (r[c] ?? '').length)));
  const line = (r: string[]): string => r.map((v, c) => v.padEnd(w[c] ?? 0)).join('  ').trimEnd();
  const foot = [
    `newest run age: ${rep.newestAgeH === null ? 'none' : `${String(rep.newestAgeH)} h`}`,
    `consecutive non-pass nights: ${String(rep.consecutiveNonPass)}`,
    `newest not-run reason: ${rep.newestNotRunReason ?? 'none'}`,
    ...(rep.corrupt > 0 ? [`${String(rep.corrupt)} unreadable history line(s)`] : []),
    ...(rep.runs.some((g) => g.durationSec !== null && !g.durationRecorded) ? ['~ = estimated from collect time (no recorded duration)'] : []),
  ];
  return [line(head), ...body.map(line), ...foot].join('\n');
}

function git(cwd: string, args: string[]): string | null {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

export interface MainIo {
  git: (cwd: string, args: string[]) => string | null;
  readFile: (path: string) => string;
}
const realIo: MainIo = { git, readFile: (p) => readFileSync(p, 'utf8') };

/** Exit 0 ok, 1 when the history file is unreadable (not ENOENT) or a git command failed (warning on stderr, `error` in the JSON), 2 on usage. */
export function main(argv: readonly string[], cwd: string = process.cwd(), io: MainIo = realIo): number {
  const usage = 'usage: e2e-runs.ts [--n 24] [--json]\n';
  if (argv.includes('--help') || argv.includes('-h')) { process.stdout.write(usage); return 0; }
  if (argv.some((a) => a.startsWith('-') && a !== '--json' && a !== '--n' && !a.startsWith('--n='))) { process.stderr.write(usage); return 2; }
  const n = argv.some((a) => a === '--n' || a.startsWith('--n=')) ? intFlagValue(argv, '--n') : DEFAULT_N; // a bare or non-digit --n is a usage error, not the default
  if (!Number.isInteger(n) || n < 1) { process.stderr.write(usage); return 2; }
  const common = io.git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (common === null) { process.stderr.write('not a git checkout\n'); return 2; }
  const problems: string[] = [];
  let lines: string[] = [];
  const histPath = join(common, 'tte-gate', 'nightly-history.jsonl');
  try { lines = io.readFile(histPath).split('\n'); } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') problems.push(`cannot read ${histPath}: ${e instanceof Error ? e.message : String(e)}`);
  }
  const pcGreens = new Set(readLedger(ledgerPath(common)).filter((r) => (r.kind === 'gate' || r.kind === 'gate-fast') && r.verdict === 'ok').map((r) => r.sha));
  const failedCmds = new Set<string>();
  const gitOrNote = (args: string[]): string | null => {
    const out = io.git(cwd, args);
    if (out === null) failedCmds.add(`git ${args[0] ?? ''}`);
    return out;
  };
  const rep = runsFrom(lines, new Date(), n, {
    subject: (sha) => gitOrNote(['log', '-1', '--format=%s', sha]) ?? '',
    behind: (sha) => { const c = gitOrNote(['rev-list', '--count', `${sha}..main`]); return c === null ? null : Number(c); },
    pcGreens,
  });
  for (const l of rep.badLines) process.stderr.write(`e2e-runs: ${histPath}: line ${String(l)} unreadable (shown as an unreadable row)\n`);
  for (const c of failedCmds) problems.push(`${c} failed for at least one run`);
  if (problems.length > 0) {
    rep.error = problems.join('; ');
    process.stderr.write(`warning: ${rep.error}\n`);
  }
  process.stdout.write(argv.includes('--json') ? `${JSON.stringify(rep, null, 2)}\n` : `${tableText(rep, osOffsetMin(new Date()))}\n`);
  return problems.length > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
