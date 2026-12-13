/** `pnpm pc:greens [--n 24] [--json] [--all] [--greens-only]`: the last N gate runs (any verdict; --greens-only: passes only) from the run ledger (read-only), newest first. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { intFlagValue } from './flag-arg';
import { ledgerPath, readLedger } from './pc-run-ledger';
import type { PcRun } from './pc-run';
import { osLocalMinutes } from './os-local-clock';
import { HOUR_MS, pad2 } from './time-units';
import { ledgerVerdicts, missedGateSlots, normVerdict, readMainLogChecked, type GateVerdict } from './gate-miss';
import type { MainCommit } from './slo-logic';
import { foldRuns, readRuns } from './run-ledger';

export const DEFAULT_N = 24;

export interface Green {
  sha: string;
  subject: string;
  startedAt: string;
  /** startedAt came from the runId stamp (submit time), not from summed stage seconds. */
  startedApprox: boolean;
  finishedAt: string;
  durationSec: number;
  machine: 'PC' | 'Mac';
  behind: number | null;
  nightly: boolean;
  runId: string;
  /** Ledger verdict (ok = pass). */
  verdict: PcRun['verdict'];
  /** Failing stage when recorded. */
  stage: string | null;
  /** Count of recorded failing tests (capped by the ledger), null when none recorded. */
  failed: number | null;
}

export interface GreensReport { greens: Green[]; /** Every gate run (any verdict), newest first; greens only counts passes. */ runs: Green[]; /** null = unknown (git log of main failed; see missedUnknown), never zero */ missedHours: number | null; missedUnknown?: string; missedSlots: string[]; newestAgeH: number | null }

/** Lookups that need IO; the caller supplies them so greensFrom stays pure. */
export interface GreenCtx {
  subject?: (sha: string) => string;
  behind?: (sha: string) => number | null;
  /** Summed stage seconds of the fetched gate-summary.json for a runId, or null when absent. */
  summarySec?: (runId: string) => number | null;
  /** First-parent log of main (what each slot owed); absent: nothing is owed and no slot is missed. */
  mainLog?: readonly MainCommit[];
  /** Set when the main log could not be read: the miss count is then unknown, not zero. */
  mainLogError?: string;
  /** Gate verdicts from outside the pc-run ledger (the run ledger), as slo:check also reads them. */
  extraVerdicts?: readonly GateVerdict[];
}

/** `20261201-045344-unit-3c70b2` -> `2026-12-01T04:53:44.000Z` (the stamp is UTC); null when it does not parse. */
export function submittedAtFromRunId(runId: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})(?:-|$)/.exec(runId);
  return m ? `${m[1] ?? ''}-${m[2] ?? ''}-${m[3] ?? ''}T${m[4] ?? ''}:${m[5] ?? ''}:${m[6] ?? ''}.000Z` : null;
}

const isGate = (r: PcRun): boolean => r.kind === 'gate' || r.kind === 'gate-fast';

/** OS-minus-Node clock offset in minutes (-720..720), from the minutes since midnight each one reports. */
export function osOffsetMin(now: Date, osMinutes: number = osLocalMinutes(undefined, now)): number {
  const d = (osMinutes - (now.getHours() * 60 + now.getMinutes())) % 1440;
  return d > 720 ? d - 1440 : d < -720 ? d + 1440 : d;
}

/**
 * Consecutive missed daytime gate slots as ISO slot starts, newest first: the SAME count slo:check reports (gate-miss.ts), so the two agree.
 * A slot is served only by a pass/red gate verdict (a submission alone does not); `mainLog` says what was owed; `offsetMin` = OS minus Node clock.
 */
export function missedSlots(rows: readonly PcRun[], now: Date, offsetMin: number = osOffsetMin(now), mainLog: readonly MainCommit[] = [], extra: readonly GateVerdict[] = []): string[] {
  const verdicts = [...ledgerVerdicts(rows), ...extra];
  return missedGateSlots({ nowMs: now.getTime(), localOffsetMin: offsetMin, mainLog, verdicts }).map((m) => new Date(m.slotMs).toISOString());
}

export function greensFrom(rows: readonly PcRun[], nightlyShas: ReadonlySet<string> | readonly string[], now: Date, n: number = DEFAULT_N, ctx: GreenCtx = {}, all = false, offsetMin?: number): GreensReport {
  const nightly = nightlyShas instanceof Set ? nightlyShas : new Set(nightlyShas);
  const nowMs = now.getTime();
  const fin = (r: PcRun): number => Date.parse(r.finishedAt);
  const gates = rows.filter((r) => (all || r.machine === 'pc') && isGate(r) && Number.isFinite(fin(r)) && fin(r) <= nowMs).sort((a, b) => fin(b) - fin(a));
  const toGreen = (r: PcRun): Green => {
    const sec = ctx.summarySec?.(r.runId) ?? null;
    const submitted = submittedAtFromRunId(r.runId);
    const approx = sec === null || sec <= 0;
    const startMs = approx ? (submitted !== null ? Date.parse(submitted) : fin(r)) : fin(r) - sec * 1000;
    return {
      sha: r.sha.slice(0, 7),
      subject: ctx.subject?.(r.sha) ?? '',
      startedAt: new Date(startMs).toISOString(),
      startedApprox: approx,
      finishedAt: r.finishedAt,
      durationSec: Math.max(0, Math.round((fin(r) - startMs) / 1000)),
      machine: r.machine === 'pc' ? 'PC' : 'Mac',
      behind: ctx.behind?.(r.sha) ?? null,
      nightly: nightly.has(r.sha),
      runId: r.runId,
      verdict: r.verdict,
      stage: r.stage,
      failed: r.failing.length > 0 ? r.failing.length : null,
    };
  };
  const cut = Math.max(0, n);
  const greens = gates.filter((r) => r.verdict === 'ok').slice(0, cut).map(toGreen);
  const runs = gates.slice(0, cut).map(toGreen);
  const unknown = ctx.mainLogError;
  const slots = unknown === undefined ? missedSlots(rows, now, offsetMin, ctx.mainLog, ctx.extraVerdicts) : [];
  const newest = greens[0];
  return { greens, runs, missedHours: unknown === undefined ? slots.length : null, ...(unknown === undefined ? {} : { missedUnknown: unknown }), missedSlots: slots, newestAgeH: newest ? Math.round(((nowMs - Date.parse(newest.finishedAt)) / HOUR_MS) * 10) / 10 : null };
}

/** The newest green gate run (full sha) at or before now, from the shared ledger; null when none. No output. */
export function newestGreen(now: Date, rows?: readonly PcRun[]): { sha: string; finishedAt: string } | null {
  const src = rows ?? readLedger(ledgerPath(commonDir(process.cwd())));
  let best: PcRun | null = null;
  for (const r of src) {
    const t = Date.parse(r.finishedAt);
    if (r.machine !== 'pc' || !isGate(r) || r.verdict !== 'ok' || !Number.isFinite(t) || t > now.getTime()) continue;
    if (!best || t > Date.parse(best.finishedAt)) best = r;
  }
  return best ? { sha: best.sha, finishedAt: best.finishedAt } : null;
}

function commonDir(cwd: string): string {
  return execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8' }).trim();
}

/** OS-local `YYYY-MM-DD HH:MM`: Node's local time plus `offsetMin` (OS minus Node clock, `osOffsetMin`), since Node's tz data can lag the OS by an hour. */
export const localStamp = (iso: string, offsetMin = 0): string => { const d = new Date(new Date(iso).getTime() + offsetMin * 60_000); return `${String(d.getFullYear())}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const dur = (s: number): string => `${String(Math.floor(s / 60))}m${pad2(s % 60)}s`;

/** pass/red/not-run/cancelled for the table; the ledger has no cancelled verdict, a cancelled or superseded job is a not-run row whose stage says so. */
const verdictWord = (g: Pick<Green, 'verdict' | 'stage'>): string => (g.verdict === 'ok' ? 'pass' : g.verdict === 'not-run' && /cancel|supersed/i.test(g.stage ?? '') ? 'cancelled' : g.verdict);

export function tableText(rep: GreensReport, greensOnly = false, offsetMin = 0): string {
  const head = ['#', 'verdict', 'commit', 'started', 'completed', 'duration', 'machine', 'behind', 'nightly', 'fail detail'];
  const body = (greensOnly ? rep.greens : rep.runs).map((g, i) => [String(i + 1), verdictWord(g), `${g.sha} ${g.subject.length > 50 ? `${g.subject.slice(0, 49)}~` : g.subject}`, `${localStamp(g.startedAt, offsetMin)}${g.startedApprox ? '~' : ''}`, localStamp(g.finishedAt, offsetMin), `${g.startedApprox ? '~' : ''}${dur(g.durationSec)}`, g.machine, g.behind === null ? '?' : String(g.behind), g.nightly ? 'yes' : '', [g.stage ?? '', g.failed === null ? '' : `${String(g.failed)} failed`].filter((x) => x !== '').join(' ')]);
  const w = head.map((h, c) => Math.max(h.length, ...body.map((r) => (r[c] ?? '').length)));
  const line = (r: string[]): string => r.map((v, c) => v.padEnd(w[c] ?? 0)).join('  ').trimEnd();
  const foot = `missed gate slots: ${rep.missedHours === null ? `UNKNOWN (RED: git log of main failed: ${rep.missedUnknown ?? '?'})` : String(rep.missedHours)}; newest green age: ${rep.newestAgeH === null ? 'none' : `${String(rep.newestAgeH)} h`} (~ = approximate, from the run id)`;
  return [line(head), ...body.map(line), foot].join('\n');
}

function git(cwd: string, args: string[]): string | null {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

const USAGE = 'usage: pc-greens.ts [--n 24] [--json] [--all] [--greens-only]\n';

/** True when every argument is a known flag, or the value token right after a bare --n. */
function argsKnown(argv: readonly string[]): boolean {
  return argv.every((a, i) => a === '--json' || a === '--all' || a === '--greens-only' || a === '--n' || a.startsWith('--n=') || (i > 0 && argv[i - 1] === '--n'));
}

export function main(argv: readonly string[], cwd: string = process.cwd()): number {
  if (argv.includes('--help') || argv.includes('-h')) { process.stdout.write(USAGE); return 0; }
  if (!argsKnown(argv)) { process.stderr.write(USAGE); return 2; }
  const n = argv.some((a) => a === '--n' || a.startsWith('--n=')) ? intFlagValue(argv, '--n') : DEFAULT_N; // a bare or non-digit --n is a usage error, not the default
  if (!Number.isInteger(n) || n < 1) { process.stderr.write(USAGE); return 2; }
  const common = commonDir(cwd);
  const rows = readLedger(ledgerPath(common));
  const nightly = new Set<string>();
  const hist = join(common, 'tte-gate', 'nightly-history.jsonl');
  if (existsSync(hist)) {
    for (const l of readFileSync(hist, 'utf8').split('\n')) {
      try { const s = JSON.parse(l) as { sha?: unknown }; if (typeof s.sha === 'string') nightly.add(s.sha); } catch { /* skip */ }
    }
  }
  try { // the night in flight or just picked is not in history yet
    const cur = JSON.parse(readFileSync(join(common, 'tte-gate', 'nightly-status.json'), 'utf8')) as { sha?: unknown };
    if (typeof cur.sha === 'string') nightly.add(cur.sha);
  } catch { /* no status */ }
  const log = readMainLogChecked(cwd);
  const rep = greensFrom(rows, nightly, new Date(), n, {
    subject: (sha) => git(cwd, ['log', '-1', '--format=%s', sha]) ?? '',
    behind: (sha) => { const c = git(cwd, ['rev-list', '--count', `${sha}..main`]); return c === null ? null : Number(c); },
    ...(log.ok ? { mainLog: log.log } : { mainLogError: log.error }),
    extraVerdicts: foldRuns(readRuns(join(common, 'tte-gate'))).flatMap((r) => (r.kind === 'gate' && r.lane === 'commit' && r.endedAt && r.verdict ? [{ sha: r.sha, endedMs: Date.parse(r.endedAt), verdict: normVerdict(r.verdict) }] : [])),
    summarySec: (id) => {
      const f = join(common, 'tte-gate', 'pc-gate', id, 'out', 'fetch', '.git', 'tte-gate', 'gate-summary.json');
      try {
        const s = JSON.parse(readFileSync(f, 'utf8')) as { steps?: { sec?: number }[] };
        const t = (s.steps ?? []).reduce((a, x) => a + (typeof x.sec === 'number' ? x.sec : 0), 0);
        return t > 0 ? t : null;
      } catch { return null; }
    },
  }, argv.includes('--all'));
  process.stdout.write(argv.includes('--json') ? `${JSON.stringify(rep, null, 2)}\n` : `${tableText(rep, argv.includes('--greens-only'), osOffsetMin(new Date()))}\n`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
