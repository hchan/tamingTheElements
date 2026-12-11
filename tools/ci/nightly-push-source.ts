/**
 * T8 B: two views of history for the 02:00 push path. `legacy` is nightly-history.jsonl and pc-runs.jsonl as read today;
 * `ledger` is the folded runs.jsonl (readRuns with months 2). Pure projections plus one never-throwing loader; no clock, no git.
 * Default mode is `compare` (both views built, legacy decides, differences logged); TTE_PUSH_READ_LEGACY=1 forces `legacy`.
 */
import { existsSync, statSync } from 'node:fs';
import { foldRuns, readRuns, runsPath, type FoldedRun } from './run-ledger';
import { validateStatus, type NightlyStatus, type NightlyState, type TestRef } from './nightly-status';
import { PUSH_EXEMPT_RED_CLASSES, type PushBlockRow } from './nightly-pc-gate';
import type { PcRun } from './pc-run';

export type PushReadMode = 'legacy' | 'compare' | 'ledger';
type Env = Readonly<Record<string, string | undefined>>;
const bothSet = (env: Env): boolean => env['TTE_PUSH_READ_LEGACY'] === '1' && env['TTE_PUSH_READ_LEDGER'] === '1';
/** TTE_PUSH_READ_LEGACY=1 -> legacy; TTE_PUSH_READ_LEDGER=1 -> ledger (picks and PC blockers from the run ledger only); both set -> compare (see modeWarning). */
export const readMode = (env: Env): PushReadMode => (bothSet(env) ? 'compare' : env['TTE_PUSH_READ_LEGACY'] === '1' ? 'legacy' : env['TTE_PUSH_READ_LEDGER'] === '1' ? 'ledger' : 'compare');
/** The log line for conflicting mode env vars (empty when none). */
export const modeWarning = (env: Env): string[] => (bothSet(env) ? ['push source: warning: TTE_PUSH_READ_LEGACY and TTE_PUSH_READ_LEDGER both set; using compare'] : []);

export type Ledger = { readonly ok: true; readonly runs: readonly FoldedRun[]; readonly coverageStart: string } | { readonly ok: false; readonly why: string };
export type LedgerOk = Extract<Ledger, { ok: true }>;
export const unavailableLine = (why: string): string => `push source: ledger unavailable (${why}); legacy used`;

/** Folded runs of the newest two months. Never throws; missing, empty, torn-to-nothing or unreadable is `{ok:false, why}`. */
export function loadLedger(dir: string): Ledger {
  try {
    if (!existsSync(runsPath(dir))) return { ok: false, why: 'runs.jsonl missing' };
    if (statSync(runsPath(dir)).size === 0) return { ok: false, why: 'runs.jsonl empty' };
    const rows = readRuns(dir, { months: 2 });
    const first = rows[0];
    if (!first) return { ok: false, why: 'no readable rows' };
    return { ok: true, runs: foldRuns(rows), coverageStart: first.endedAt ?? first.startedAt };
  } catch (e) {
    return { ok: false, why: `unreadable: ${e instanceof Error ? e.message : String(e)}` };
  }
}

const ms = (s: string | undefined): number => (s ? Date.parse(s) : NaN);
const before = (t: string | undefined, cover: string): boolean => ms(t) < ms(cover);

const stateOf = (r: FoldedRun): NightlyState => (r.endedAt === undefined ? 'pending' : r.verdict === 'ok' ? 'pass' : r.verdict === 'red' ? 'red' : 'not-run');

function parseLegacy(lines: readonly string[]): NightlyStatus[] {
  const out: NightlyStatus[] = [];
  for (const l of lines) {
    if (l.trim() === '') continue;
    try { const v = validateStatus(JSON.parse(l) as unknown); if (v) out.push(v); } catch { /* corrupt line skipped */ }
  }
  return out;
}

export interface E2eLines {
  /** Legacy lines older than the ledger's coverage start (not counted as disagreement), then one status per ledger run, oldest first. */
  readonly lines: readonly NightlyStatus[];
  readonly backfill: readonly NightlyStatus[];
  readonly projected: readonly NightlyStatus[];
}

function project(r: FoldedRun, legacy: ReadonlyMap<string, NightlyStatus>): NightlyStatus {
  const rawId = r.rawId ?? r.runId;
  const state = stateOf(r);
  const match = legacy.get(rawId);
  let failed: TestRef[] = [];
  let flaky: TestRef[] = [];
  let unrecorded: TestRef[] = [];
  if (match) {
    failed = [...match.failed]; flaky = [...match.flaky]; unrecorded = [...match.unrecorded];
  } else if (state === 'red') {
    const n = Math.max(1, r.counts?.unrecorded ?? r.counts?.failed ?? r.failing?.length ?? 1);
    unrecorded = Array.from({ length: n }, (_, i) => { const id = `<ledger:${r.runId}:${String(i)}>`; return { file: id, title: r.failing?.[i] ?? id }; });
  }
  const c = r.counts;
  const dur = r.endedAt ? Math.max(0, ms(r.endedAt) - ms(r.startedAt)) : NaN;
  return {
    schema: 1, ...(match?.tier ? { tier: match.tier } : {}), state, sha: r.sha, rawId, startedAt: r.startedAt, finishedAt: r.endedAt ?? '', exit: r.code ?? null, ranOn: r.ranOn ?? '',
    failed, flaky, unrecorded, reason: r.reason ?? '',
    ...(c ? { counts: { total: c.total, passed: c.passed, failed: c.failed, flaky: c.flaky, skipped: c.skipped, knownRed: c.knownRed } } : {}),
    ...(Number.isFinite(dur) ? { durationMs: dur } : {}),
  };
}

/** Full e2e history in both views merged: see E2eLines. `skip-` runIds (nights skipped on an unchanged sha) are not runs. */
export function e2eLines(legacyLines: readonly string[], ledger: LedgerOk): E2eLines {
  const legacy = parseLegacy(legacyLines);
  const byRaw = new Map(legacy.map((s) => [s.rawId, s] as const));
  const backfill = legacy.filter((s) => before(s.finishedAt || s.startedAt, ledger.coverageStart));
  const projected = ledger.runs
    .filter((r) => r.kind === 'e2e' && r.lane === 'full' && !r.runId.startsWith('skip-'))
    .map((r) => project(r, byRaw));
  return { lines: [...backfill, ...projected], backfill, projected };
}

export interface PushPcRow extends PushBlockRow { readonly redClass?: string; readonly finishedAt?: string }

const KIND: Record<string, string | undefined> = { 'gate:commit': 'gate', 'gate:fast': 'gate-fast', 'e2e:full': 'e2e-nightly', 'e2e:short': 'e2e-short' };

export interface PcRows {
  readonly rows: readonly PushPcRow[];
  readonly backfill: readonly PushPcRow[];
  readonly projected: readonly PushPcRow[];
}

/**
 * PC run rows for pcGateRedBlockers: legacy pc-runs rows older than coverage start (backfill: no redClass, so the caller's
 * exemptRedShas applies to them as today), then one row per ledger gate/e2e run with redClass and note.resolvedBy carried.
 * Machine is preserved ('mac' rows stay 'mac').
 */
export function pcRows(legacy: readonly PcRun[], ledger: LedgerOk): PcRows {
  const backfill: PushPcRow[] = legacy
    .filter((r) => before(r.finishedAt, ledger.coverageStart))
    .map((r) => ({ kind: r.kind, verdict: r.verdict, sha: r.sha, runId: r.runId, machine: r.machine, finishedAt: r.finishedAt, ...(r.resolvedBy ? { resolvedBy: r.resolvedBy } : {}) }));
  const projected: PushPcRow[] = [];
  for (const r of ledger.runs) {
    const kind = KIND[`${r.kind}:${r.lane ?? ''}`];
    if (!kind || r.endedAt === undefined) continue;
    const resolvedBy = r.note?.resolvedBy;
    projected.push({
      kind, verdict: r.verdict ?? 'not-run', sha: r.sha, runId: r.runId, machine: r.machine, finishedAt: r.endedAt,
      ...(r.redClass ? { redClass: r.redClass } : {}), ...(resolvedBy ? { resolvedBy } : {}),
    });
  }
  return { rows: [...backfill, ...projected], backfill, projected };
}

/** Shas of ledger rows whose redClass does not block the push (the ledger-side counterpart of exemptRedShas). */
export const exemptShasFromRows = (rows: readonly PushPcRow[]): Set<string> =>
  new Set(rows.filter((r) => r.redClass !== undefined && PUSH_EXEMPT_RED_CLASSES.includes(r.redClass)).map((r) => r.sha));

export interface PickSource { readonly mode: PushReadMode; readonly fallback?: string; readonly diff: readonly string[] }

/**
 * T8 D2: one pick computed from both views of nightly-history. `pick` runs on the legacy lines and, in compare mode with a readable
 * ledger, on the ledger-derived lines; `id` names a pick as `<kind> <sha7>`. Different ids: `disagree` carries the blocker text and the
 * caller pushes nothing (the no-push verdict wins). Ledger unavailable: the legacy pick plus `unavailableLine`. Legacy mode: the old read.
 */
function pickBoth<P>(d: { env: Readonly<Record<string, string | undefined>>; statusDir: string; readMode?: PushReadMode }, legacyLines: readonly string[], pick: (lines: readonly string[]) => P, id: (p: P) => string): { pick: P; readSource: PickSource; disagree?: string } {
  const mode = d.readMode ?? readMode(d.env);
  const warn = d.readMode ? [] : modeWarning(d.env);
  const pick0 = pick(legacyLines);
  if (mode === 'legacy') return { pick: pick0, readSource: { mode, diff: [] } };
  const led = loadLedger(d.statusDir);
  if (!led.ok) return { pick: pick0, readSource: { mode, fallback: led.why, diff: [...warn, unavailableLine(led.why)] } };
  let other: P;
  try { other = pick(e2eLines(legacyLines, led).lines.map((s) => JSON.stringify(s))); } catch (e) { return { pick: pick0, readSource: { mode, fallback: 'ledger pick failed', diff: [...warn, unavailableLine(e instanceof Error ? e.message : String(e))] } }; }
  if (mode === 'ledger') return { pick: other, readSource: { mode, diff: id(pick0) === id(other) ? warn : [...warn, `push source: ledger mode: using ledger ${id(other)} (legacy ${id(pick0)})`] } };
  if (id(pick0) === id(other)) return { pick: pick0, readSource: { mode, diff: warn } };
  const disagree = `push source disagree: legacy ${id(pick0)} vs ledger ${id(other)}`;
  return { pick: pick0, readSource: { mode, diff: [...warn, `push source: ${disagree}`] }, disagree };
}

/** pickBoth, plus each `push source:` line to `d.out` (ledger-unavailable and disagreement notes reach the log). */
export function comparePicks<P>(d: { env: Readonly<Record<string, string | undefined>>; statusDir: string; readMode?: PushReadMode; out?: (s: string) => void }, legacyLines: readonly string[], pick: (lines: readonly string[]) => P, id: (p: P) => string): { pick: P; readSource: PickSource; disagree?: string } {
  const r = pickBoth(d, legacyLines, pick, id);
  for (const l of r.readSource.diff) d.out?.(`${l}\n`);
  return r;
}

/** Items present in only one view, compared by `key` (default JSON). */
export function diffLines<T>(a: readonly T[], b: readonly T[], key: (t: T) => string = (t) => JSON.stringify(t)): { readonly onlyA: T[]; readonly onlyB: T[] } {
  const ka = new Set(a.map(key));
  const kb = new Set(b.map(key));
  return { onlyA: a.filter((t) => !kb.has(key(t))), onlyB: b.filter((t) => !ka.has(key(t))) };
}
