/** `pnpm pipeline:table [--n 24] [--json]`: one row per commit, "why was / wasn't this pushed" (read-only). Joins the PC-run ledger, nightly history and push/fix status. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { intFlagValue } from './flag-arg';
import { parseHistory } from './e2e-runs';
import { LAST_GREEN_MAX_AGE_MS } from './nightly-target';
import { newestGreen } from './pc-greens';
import { ledgerPath, readLedger } from './pc-run-ledger';
import type { PcRun } from './pc-run';
import { HOUR_MS } from './time-units';

export const DEFAULT_N = 24;

interface PipelineRow {
  sha: string;
  subject: string;
  /** PC gate verdict from the ledger ('-' when none); ' (mac)' is appended for a Mac row. */
  gate: string;
  /** Nightly e2e state ('-' when the commit was not a nightly sha). */
  e2e: string;
  failed: number;
  flaky: number;
  pushed: boolean;
  /** First blocker of the newest push/fix status that names this sha; '' otherwise. */
  blocker: string;
  behind: number | null;
  at: string;
}

interface PushLine { sha: string; pushedSha: string; pushed: boolean; finishedAt: string; line: string; source: string; unreadable?: boolean }

export interface NewestGreen { sha: string; ageH: number; behind: number | null; staleForNightly: boolean }

export interface PipelineReport {
  rows: PipelineRow[];
  originMain: string;
  originMainAgeH: number | null;
  newestPush: string;
  /** Sources ('push' / 'fix') whose status file exists but could not be parsed; [] when none. */
  unreadable: string[];
  /** Newest PC gate green (same logic as pc:greens); null when none. */
  newestGreen: NewestGreen | null;
}

export interface PipelineCtx {
  subject?: (sha: string) => string;
  behind?: (sha: string) => number | null;
  isPushed?: (sha: string) => boolean;
  originMain?: string;
  originMainAt?: string;
}

const t = (s: string): number => Date.parse(s);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Reduce a nightly-push-status / nightly-fix-status JSON text to one line; undefined only for a missing (empty) file, a corrupt one yields an `unreadable` line. Pure. */
export function pushLine(text: string, source: string): PushLine | undefined {
  if (text.trim() === '') return undefined;
  const bad: PushLine = { sha: '', pushedSha: '', pushed: false, finishedAt: '', line: `status file UNREADABLE (${source})`, source, unreadable: true };
  try {
    const o = JSON.parse(text) as Record<string, unknown> | null;
    if (o === null || typeof o !== 'object' || Array.isArray(o)) return bad;
    const blockers = Array.isArray(o['blockers']) ? o['blockers'].filter((b): b is string => typeof b === 'string') : [];
    const pushed = o['pushed'] === true;
    const line = pushed ? 'pushed' : (blockers[0] ?? str(o['reason']));
    return { sha: str(o['sha']), pushedSha: str(o['pushedSha']), pushed, finishedAt: str(o['finishedAt']), line: line === '' ? 'not pushed (no reason recorded)' : line.replace(/\s+/g, ' ').trim(), source };
  } catch { return bad; }
}

type HistRow = ReturnType<typeof parseHistory>[number];

export function pipelineFrom(ledger: readonly PcRun[], historyLines: readonly string[], pushes: readonly PushLine[], now: Date, n: number = DEFAULT_N, ctx: PipelineCtx = {}): PipelineReport {
  interface Acc { gate?: PcRun; gateAt: number; e2e?: HistRow; e2eAt: number; seen: number }
  const by = new Map<string, Acc>();
  const get = (sha: string): Acc => {
    let a = by.get(sha);
    if (!a) { a = { gateAt: -Infinity, e2eAt: -Infinity, seen: -Infinity }; by.set(sha, a); }
    return a;
  };
  for (const r of ledger) {
    if (r.sha === '') continue;
    const a = get(r.sha);
    const at = t(r.finishedAt);
    const when = Number.isFinite(at) ? at : 0;
    a.seen = Math.max(a.seen, when);
    if ((r.kind === 'gate' || r.kind === 'gate-fast') && when >= a.gateAt) { a.gate = r; a.gateAt = when; }
  }
  for (const h of parseHistory(historyLines)) {
    if (h.sha === '') continue;
    const a = get(h.sha);
    const at = t(h.startedAt);
    const when = Number.isFinite(at) ? at : 0;
    a.seen = Math.max(a.seen, when);
    if (when >= a.e2eAt) { a.e2e = h; a.e2eAt = when; }
  }
  const newestFirst = [...pushes].sort((x, y) => t(y.finishedAt) - t(x.finishedAt));
  const rows: PipelineRow[] = [...by.entries()].sort((x, y) => y[1].seen - x[1].seen).slice(0, Math.max(0, n)).map(([sha, a]) => {
    const named = newestFirst.find((p) => p.sha === sha || p.pushedSha === sha);
    return {
      sha: sha.slice(0, 7),
      subject: ctx.subject?.(sha) ?? '',
      gate: a.gate ? `${a.gate.verdict === 'ok' ? (a.gate.kind === 'gate-fast' ? 'fast-pass' : 'pass') : a.gate.verdict}${a.gate.machine === 'mac' ? ' (mac)' : ''}` : '-',
      e2e: a.e2e ? a.e2e.state : '-',
      failed: a.e2e?.failed ?? 0,
      flaky: a.e2e?.flaky ?? 0,
      pushed: ctx.isPushed?.(sha) ?? false,
      blocker: named && !named.pushed ? `${named.line} [${named.source}]` : '',
      behind: ctx.behind?.(sha) ?? null,
      at: Number.isFinite(a.seen) && a.seen > 0 ? new Date(a.seen).toISOString() : '',
    };
  });
  const np = newestFirst.find((p) => p.unreadable !== true);
  const oat = ctx.originMainAt === undefined ? NaN : t(ctx.originMainAt);
  // Only a full gate:commit counts as green; a cheap gate:fast pass is not (greenline-gate-fast-not-pc-green).
  const g = newestGreen(now, ledger.filter((r) => r.kind === 'gate'));
  const gMs = g ? t(g.finishedAt) : NaN;
  const gAge = Number.isFinite(gMs) ? Math.round(((now.getTime() - gMs) / HOUR_MS) * 10) / 10 : NaN;
  return {
    rows,
    newestGreen: g && Number.isFinite(gAge) ? { sha: g.sha.slice(0, 7), ageH: gAge, behind: ctx.behind?.(g.sha) ?? null, staleForNightly: gAge >= LAST_GREEN_MAX_AGE_MS / HOUR_MS } : null,
    originMain: (ctx.originMain ?? '').slice(0, 7),
    originMainAgeH: Number.isFinite(oat) ? Math.round(((now.getTime() - oat) / HOUR_MS) * 10) / 10 : null,
    unreadable: pushes.filter((p) => p.unreadable === true).map((p) => p.source),
    newestPush: np ? `${np.source} ${np.finishedAt}: ${np.line}` : 'none',
  };
}

export function greenLine(g: NewestGreen | null): string {
  return g === null ? 'newest PC green: none (nightly target: STALE >6h)' : `newest PC green: ${g.sha} ${String(g.ageH)}h old, ${g.behind === null ? '?' : String(g.behind)} behind main (nightly target: ${g.staleForNightly ? 'STALE >6h' : 'fresh'})`;
}

export function tableText(rep: PipelineReport): string {
  const head = ['#', 'commit', 'pc gate', 'nightly e2e', 'failed', 'flaky', 'pushed', 'behind', 'blocker'];
  const body = rep.rows.map((r, i) => [String(i + 1), `${r.sha} ${r.subject.length > 50 ? `${r.subject.slice(0, 49)}~` : r.subject}`.trimEnd(), r.gate, r.e2e, String(r.failed), String(r.flaky), r.pushed ? 'yes' : 'no', r.behind === null ? '?' : String(r.behind), r.blocker]);
  const w = head.map((h, c) => Math.max(h.length, ...body.map((r) => (r[c] ?? '').length)));
  const line = (r: string[]): string => r.map((v, c) => v.padEnd(w[c] ?? 0)).join('  ').trimEnd();
  const foot = [`origin/main: ${rep.originMain === '' ? '?' : rep.originMain}, age ${rep.originMainAgeH === null ? '?' : `${String(rep.originMainAgeH)} h`}`, `newest push status: ${rep.newestPush}`, ...rep.unreadable.map((u) => `UNREADABLE nightly-${u === 'fix' ? 'fix' : 'push'}-status.json (corrupt, not shown above)`), greenLine(rep.newestGreen)];
  return [line(head), ...body.map(line), ...foot].join('\n');
}

function git(cwd: string, args: string[]): string | null {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

/** Read a status file: ENOENT is a missing file (empty text); any other error (EACCES, EISDIR, ...) is surfaced as `error` (the code), never as missing. */
export function readStatus(path: string): { text: string; error?: string } {
  try { return { text: readFileSync(path, 'utf8') }; } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    return code === 'ENOENT' ? { text: '' } : { text: '', error: code ?? 'error' };
  }
}

/** Like pushLine, but a read error becomes an `unreadable` line naming the path and code. */
export function pushLineFromFile(path: string, source: string): PushLine | undefined {
  const r = readStatus(path);
  if (r.error !== undefined) return { sha: '', pushedSha: '', pushed: false, finishedAt: '', line: `status file UNREADABLE (${source}): ${path} (${r.error})`, source, unreadable: true };
  return pushLine(r.text, source);
}

export function main(argv: readonly string[], cwd: string = process.cwd()): number {
  // Accepted: --json, --n <value>, --n=<value>; anything else is a typo and is rejected.
  const unknown = argv.some((a, i) => !(a === '--json' || a === '--n' || a.startsWith('--n=') || argv[i - 1] === '--n'));
  if (unknown) { process.stderr.write('usage: commit-pipeline.ts [--n 24] [--json]\n'); return 2; }
  const hasN = argv.includes('--n') || argv.some((a) => a.startsWith('--n='));
  const n = hasN ? intFlagValue(argv, '--n') : DEFAULT_N;
  if (!Number.isSafeInteger(n) || n < 1) { process.stderr.write('usage: commit-pipeline.ts [--n 24] [--json]\n'); return 2; }
  const common = git(cwd, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (common === null) { process.stderr.write('not a git checkout\n'); return 2; }
  const dir = join(common, 'tte-gate');
  const hist = readStatus(join(dir, 'nightly-history.jsonl'));
  if (hist.error !== undefined) process.stderr.write(`unreadable: ${join(dir, 'nightly-history.jsonl')} (${hist.error})\n`);
  const pushes = [pushLineFromFile(join(dir, 'nightly-push-status.json'), 'push'), pushLineFromFile(join(dir, 'nightly-fix-status.json'), 'fix')].filter((p): p is PushLine => p !== undefined);
  const rep = pipelineFrom(readLedger(ledgerPath(common)), hist.text.split('\n'), pushes, new Date(), n, {
    subject: (sha) => git(cwd, ['log', '-1', '--format=%s', sha]) ?? '',
    behind: (sha) => { const c = git(cwd, ['rev-list', '--count', `${sha}..main`]); return c === null ? null : Number(c); },
    isPushed: (sha) => { try { execFileSync('git', ['merge-base', '--is-ancestor', sha, 'origin/main'], { cwd, stdio: 'ignore' }); return true; } catch { return false; } },
    originMain: git(cwd, ['rev-parse', 'origin/main']) ?? '',
    originMainAt: git(cwd, ['log', '-1', '--format=%cI', 'origin/main']) ?? '',
  });
  process.stdout.write(argv.includes('--json') ? `${JSON.stringify(rep, null, 2)}\n` : `${tableText(rep)}\n`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
