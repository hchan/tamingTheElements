// Nightly full e2e on the PC: the recorded status and its pure logic. No fs, no git, no clock (callers inject them).
// The status file lives in `<git common dir>/tte-gate/nightly-status.json`; see tools/ci/nightly-e2e.ts and docs/TESTING.md.
import { errorLinesOf } from './e2e-report';
import { redact } from './redact';

export const STALE_HOURS = 36;
export const HISTORY_MAX = 60;
export const SHA_RE = /^[0-9a-f]{40}$/;

export type NightlyState = 'pass' | 'red' | 'not-run' | 'pending';

export interface TestRef {
  readonly file: string;
  readonly title: string;
  /** Set (> 1) when identical file+title entries were collapsed into this one by dedupeByTitle. */
  readonly times?: number;
  /** Spec line and first error line of a failed test (from the JSON report); absent in older statuses. */
  readonly line?: number;
  readonly error?: string;
  /** Distinct first-error lines of collapsed repeats that differ from `error` (dedupeByTitle); absent when all repeats agree. */
  readonly otherErrors?: readonly string[];
}

/** ` (+N other errors: a; b)` for collapsed repeats whose errors differ; each clipped to 120 chars. */
export function otherErrorsNote(t: TestRef): string {
  const o = t.otherErrors ?? [];
  return o.length ? ` (+${String(o.length)} other error${o.length > 1 ? 's' : ''}: ${o.map((e) => e.slice(0, 120)).join('; ')})` : '';
}

/** `file:line` plus the first error line, e.g. for "Do next" lines; just the file when no detail was recorded. */
export function refWhere(t: TestRef): string {
  return `${t.file}${t.line ? `:${String(t.line)}` : ''}${t.error ? ` ${t.error}` : ''}${otherErrorsNote(t)}`;
}
export interface Counts {
  readonly total: number;
  readonly passed: number;
  readonly failed: number;
  readonly flaky: number;
  readonly skipped: number;
  /** Failed entries matching tools/ci/known-red.json. */
  readonly knownRed: number;
}
/** Which spec set a nightly ran: the whole suite, or the important / rest half (e2e-nightly-set.ts). */
export type NightlyTier = 'full' | 'important' | 'rest';
export const NIGHTLY_TIERS: readonly NightlyTier[] = ['full', 'important', 'rest'];
export interface NightlyStatus {
  readonly schema: 1;
  /** Absent in rows written before tiers existed: those read as `full` (see tierOf). */
  readonly tier?: NightlyTier;
  readonly state: NightlyState;
  readonly sha: string;
  readonly rawId: string;
  readonly startedAt: string;
  readonly finishedAt: string;
  readonly exit: number | null;
  readonly ranOn: string;
  readonly failed: readonly TestRef[];
  readonly flaky: readonly TestRef[];
  readonly unrecorded: readonly TestRef[];
  readonly reason: string;
  /** Optional (schema 1 files written before these fields existed lack them). */
  readonly durationMs?: number;
  readonly counts?: Counts;
  /** Total specs of the previous run in nightly-history.jsonl, when known. */
  readonly prevTotal?: number;
  /** `preview EXITED` plus `gave up` lines in the night's e2e-server*.log files (0 = clean night). */
  readonly previewExited?: number;
  /** Last lines of a failed collect's stderr (already redacted); set only when the collect had no results. */
  readonly collectTail?: readonly string[];
  /** "Died before report" cause lines (diedBeforeReport in e2e-failure-detail.ts, already redacted); set only when the collect had no results. */
  readonly diedBeforeReport?: readonly string[];
  /** Set by reconcileStatus on read (never stored): an older status whose entries carry no `times`, so the listed sum is below counts.failed. */
  readonly collapsedRepeatsUnknown?: true;
}
export const COLLECT_TAIL_LINES = 12;

/** Last COLLECT_TAIL_LINES non-empty lines of `text`, each passed through `scrub` (the caller supplies the redactor). */
export function tailLines(text: string, scrub: (s: string) => string): string[] {
  return text.split('\n').map((l) => l.trimEnd()).filter(Boolean).slice(-COLLECT_TAIL_LINES).map((l) => scrub(l));
}
export interface KnownRed {
  readonly file: string;
  readonly titleIncludes: string;
}
export interface Results {
  readonly passed: number;
  readonly failed: readonly TestRef[];
  readonly flaky: readonly TestRef[];
  /** Playwright `stats.skipped`; optional so older callers need not set it. */
  readonly skipped?: number;
}

interface PwTest {
  status?: string;
  results?: { status?: string; error?: { message?: string } }[];
}
interface PwSpec {
  title?: string;
  file?: string;
  line?: number;
  tests?: PwTest[];
}
interface PwSuite {
  title?: string;
  file?: string;
  specs?: PwSpec[];
  suites?: PwSuite[];
}

/** Playwright `--reporter=json` output -> failed and flaky tests (by file + title) and a pass count. */
export function parseResults(json: unknown): Results {
  const failed: TestRef[] = [];
  const flaky: TestRef[] = [];
  let passed = 0;
  const walk = (s: PwSuite, file: string, path: readonly string[]): void => {
    const f = s.file ?? file;
    for (const spec of Array.isArray(s.specs) ? s.specs : []) {
      // Full title (describe path + spec title): the same spec title under two describes is two reds, not one.
      const base = { file: spec.file ?? f, title: [...path, spec.title ?? ''].filter(Boolean).join(' > ') };
      const failRes = (spec.tests ?? []).flatMap((t) => t.results ?? []).find((r) => r.status !== 'passed' && r.status !== 'skipped' && r.error?.message);
      const err = errorLinesOf(failRes?.error?.message)[0];
      const ref: TestRef = { ...base, ...(spec.line ? { line: spec.line } : {}), ...(err ? { error: redact(err).slice(0, 200) } : {}) };
      const statuses = (spec.tests ?? []).map((t) => t.status);
      // One entry per test (a spec runs once per project/repeat): Playwright's stats count tests, so the list must too.
      const bad = statuses.filter((x) => x === 'unexpected').length;
      for (let i = 0; i < bad; i++) failed.push(ref);
      if (bad === 0) for (const x of statuses) if (x === 'flaky') flaky.push(ref);
      passed += statuses.filter((x) => x === 'expected').length;
    }
    for (const c of Array.isArray(s.suites) ? s.suites : []) walk(c, f, c.title && c.title !== f && c.title !== c.file ? [...path, c.title] : path);
  };
  const root = (json ?? {}) as PwSuite & { stats?: { skipped?: unknown } };
  for (const s of Array.isArray(root.suites) ? root.suites : []) walk(s, s.file ?? '', []);
  // A failure Playwright counted but that is not under any spec's tests (e.g. a beforeAll error): keep the sums equal.
  const un = (root.stats as { unexpected?: unknown } | undefined)?.unexpected;
  if (typeof un === 'number' && Number.isFinite(un) && un > failed.length) failed.push({ file: '', title: '<unlisted>', times: un - failed.length });
  const sk = root.stats?.skipped;
  return { passed, failed, flaky, skipped: typeof sk === 'number' && Number.isFinite(sk) && sk >= 0 ? sk : 0 };
}

/** Lines mentioning `preview EXITED` or `gave up` (written by tools/ci/e2e-server.ts) across the given log texts. */
export function countPreviewExited(logs: readonly string[]): number {
  return logs.reduce((n, t) => n + t.split('\n').filter((l) => /preview EXITED|gave up/.test(l)).length, 0);
}

/** Failed tests not covered by a known-red entry (same file, title contains the entry's substring). */
export function unrecordedFailures(failed: readonly TestRef[], known: readonly KnownRed[]): TestRef[] {
  // Playwright reports the file relative to testDir ('x.spec.ts'); known-red.json uses 'tests/e2e/x.spec.ts'. Same spec either way.
  const same = (a: string, b: string): boolean => a === b || a.endsWith(`/${b}`) || b.endsWith(`/${a}`);
  return failed.filter((t) => !known.some((k) => same(t.file, k.file) && t.title.includes(k.titleIncludes)));
}

/** One entry per file+title; collapsed repeats are kept as `times` so the list still adds up to the raw counts. */
export function dedupeByTitle<T extends TestRef>(refs: readonly T[]): T[] {
  const byKey = new Map<string, { ref: T; n: number; others: string[] }>();
  for (const t of refs) {
    const k = `${t.file}\0${t.title}`;
    const e = byKey.get(k);
    const errs = [...(t.error ? [t.error] : []), ...(t.otherErrors ?? [])];
    if (e) {
      e.n += t.times ?? 1;
      for (const x of errs) if (x !== e.ref.error && !e.others.includes(x)) e.others.push(x);
    } else byKey.set(k, { ref: t, n: t.times ?? 1, others: [...(t.otherErrors ?? [])] });
  }
  return [...byKey.values()].map(({ ref, n, others }) => ({ ...ref, ...(n > 1 ? { times: n } : {}), ...(others.length ? { otherErrors: others } : {}) }));
}

/** Map a router exit code to a state. Only a completed run with results can be pass or red; everything else is not-run. */
export function stateFromExit(code: number, hasResults: boolean): NightlyState {
  if (code === 0 && hasResults) return 'pass';
  if (code === 1 && hasResults) return 'red';
  return 'not-run';
}

/** Why a router exit code means "nothing learned" (94 unreachable, 95 busy, 97 not set up, 93 lost, 130 cancelled, 89 mac-only). */
export function exitReason(code: number): string {
  const m: Record<number, string> = {
    89: 'run was not routed to the PC',
    93: 'PC job lost',
    94: 'PC unreachable',
    95: 'PC busy',
    96: 'PC refused the job',
    97: 'PC not set up',
    130: 'cancelled',
  };
  return m[code] ?? (code === 0 || code === 1 ? 'no results.json' : `router exit ${String(code)}`);
}

/** The first `raw-<id>` token in router output (stderr says `queued raw-... in cpu-full`). */
export function parseRawId(text: string): string | undefined {
  return /\braw-[A-Za-z0-9][\w-]*/.exec(text)?.[0];
}

export function isStale(s: NightlyStatus, nowMs: number, maxHours = STALE_HOURS): boolean {
  const t = Date.parse(s.finishedAt || s.startedAt);
  return !Number.isFinite(t) || nowMs - t > maxHours * 3600_000;
}

/** Validate a parsed status file; undefined when missing or corrupt (callers treat that as not-run, never as pass). */
export function validateStatus(v: unknown): NightlyStatus | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const o = v as Record<string, unknown>;
  const states: unknown[] = ['pass', 'red', 'not-run', 'pending'];
  const refs = (x: unknown): TestRef[] | undefined =>
    Array.isArray(x) && x.every((r) => typeof r === 'object' && r !== null && typeof (r as TestRef).file === 'string' && typeof (r as TestRef).title === 'string') ? (x as TestRef[]) : undefined;
  const failed = refs(o['failed']);
  const flaky = refs(o['flaky']);
  const unrecorded = refs(o['unrecorded']);
  if (o['schema'] !== 1 || !states.includes(o['state']) || !failed || !flaky || !unrecorded) return undefined;
  if (typeof o['sha'] !== 'string' || typeof o['rawId'] !== 'string' || typeof o['startedAt'] !== 'string' || typeof o['finishedAt'] !== 'string') return undefined;
  if (typeof o['ranOn'] !== 'string' || typeof o['reason'] !== 'string') return undefined;
  if (o['exit'] !== null && typeof o['exit'] !== 'number') return undefined;
  const ct = o['collectTail'];
  if (ct !== undefined && !(Array.isArray(ct) && ct.every((l) => typeof l === 'string'))) return undefined;
  const dbr = o['diedBeforeReport'];
  if (dbr !== undefined && !(Array.isArray(dbr) && dbr.every((l) => typeof l === 'string'))) return undefined;
  if (o['tier'] !== undefined && !NIGHTLY_TIERS.includes(o['tier'] as NightlyTier)) return undefined;
  for (const k of ['durationMs', 'prevTotal', 'previewExited']) if (o[k] !== undefined && typeof o[k] !== 'number') return undefined;
  const c = o['counts'];
  if (c !== undefined && (typeof c !== 'object' || c === null || !['total', 'passed', 'failed', 'flaky', 'skipped', 'knownRed'].every((k) => typeof (c as Record<string, unknown>)[k] === 'number'))) return undefined;
  return o as unknown as NightlyStatus;
}

/** The PC is the only e2e host, so a status that records no router line still ran there. */
export const NIGHTLY_HOST = 'pc';

/** The tier a row ran; rows without one are full runs. */
export const tierOf = (s: { readonly tier?: NightlyTier }): NightlyTier => s.tier ?? 'full';

export function pendingStatus(sha: string, rawId: string, startedAt: string, reason = 'submitted, not collected yet', tier?: NightlyTier): NightlyStatus {
  return { schema: 1, ...(tier ? { tier } : {}), state: 'pending', sha, rawId, startedAt, finishedAt: '', exit: null, ranOn: NIGHTLY_HOST, failed: [], flaky: [], unrecorded: [], reason };
}

/** Router exits of an attach that mean the PC was busy or unreachable, not that the job ended (94 unreachable, 95 busy). */
const STILL_RUNNING_EXITS: readonly number[] = [94, 95];

/**
 * The status to keep when a collect gave up while the job may still be executing on the PC (retry cutoff reached, or the PC could not be
 * asked): pending with the job id and an explicit "still running" reason, never not-run or lost, so a later collect (the 05:00 slot) attaches
 * again. Undefined when the collect really ended (results, or job lost 93, or any other exit): that status stands.
 */
export function stillRunningStatus(prev: NightlyStatus, after: NightlyStatus | undefined, at: string): NightlyStatus | undefined {
  if (prev.state !== 'pending' || prev.rawId === '' || !after) return undefined;
  const open = after.state === 'pending' || (after.state === 'not-run' && after.exit !== null && STILL_RUNNING_EXITS.includes(after.exit));
  return open ? pendingStatus(prev.sha, prev.rawId, prev.startedAt, `still running at ${at}: not collected yet (job ${prev.rawId} is not cancelled; collect again later)`, prev.tier) : undefined;
}

export function notRunStatus(sha: string, startedAt: string, finishedAt: string, exit: number | null, reason: string, rawId = '', tier?: NightlyTier): NightlyStatus {
  return { schema: 1, ...(tier ? { tier } : {}), state: 'not-run', sha, rawId, startedAt, finishedAt, exit, ranOn: '', failed: [], flaky: [], unrecorded: [], reason };
}

/** Status after collecting a finished job. */
export function finishStatus(prev: NightlyStatus, exit: number, results: Results | undefined, known: readonly KnownRed[], finishedAt: string, ranOn: string, prevTotal?: number, previewExited?: number, collectTail?: readonly string[], diedBeforeReport?: readonly string[]): NightlyStatus {
  const ms = Date.parse(finishedAt) - Date.parse(prev.startedAt);
  const base = { ...prev, finishedAt, exit, ranOn: ranOn.trim() === '' ? NIGHTLY_HOST : ranOn, ...(Number.isFinite(ms) && ms >= 0 ? { durationMs: ms } : {}), ...(previewExited !== undefined ? { previewExited } : {}) };
  if (!results) return { ...base, state: 'not-run', failed: [], flaky: [], unrecorded: [], reason: exitReason(exit), ...(collectTail?.length ? { collectTail } : {}), ...(diedBeforeReport?.length ? { diedBeforeReport } : {}) };
  const rawUnrecorded = unrecordedFailures(results.failed, known);
  const unrecorded = dedupeByTitle(rawUnrecorded);
  const skipped = results.skipped ?? 0;
  const counts: Counts = {
    total: results.passed + results.failed.length + results.flaky.length + skipped,
    passed: results.passed,
    failed: results.failed.length,
    flaky: results.flaky.length,
    skipped,
    knownRed: results.failed.length - rawUnrecorded.length,
  };
  const state = stateFromExit(exit, true);
  const reason = state === 'pass' ? '' : state === 'red' ? `${String(results.failed.length)} failed` : exitReason(exit);
  return { ...base, state, failed: dedupeByTitle(results.failed), flaky: dedupeByTitle(results.flaky), unrecorded, reason, counts, ...(prevTotal !== undefined ? { prevTotal } : {}) };
}

/** `1h12m`, `45m`, `3m20s` style duration. */
export function formatDuration(ms: number): string {
  const sec = Math.round(ms / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${String(h)}h${String(m).padStart(2, '0')}m`;
  return m > 0 ? `${String(m)}m${String(sec % 60).padStart(2, '0')}s` : `${String(sec)}s`;
}

/** One summary line, e.g. `full e2e: 1h12m, 1480 tests: 1465 passed, 3 failed (2 known-red), 9 flaky, 3 skipped (prev 1480)`; undefined without counts. */
export function summaryLine(s: NightlyStatus): string | undefined {
  const c = s.counts;
  if (!c) return undefined;
  const dur = s.durationMs !== undefined ? `${formatDuration(s.durationMs)}, ` : '';
  const prev = s.prevTotal !== undefined ? ` (prev ${String(s.prevTotal)})` : '';
  return `${tierOf(s)} e2e: ${dur}${String(c.total)} tests: ${String(c.passed)} passed, ${String(c.failed)} failed (${String(c.knownRed)} known-red), ${String(c.flaky)} flaky, ${String(c.skipped)} skipped${prev}`;
}

/** Total specs of the newest history line that has counts (history is newest-last JSONL). */
export function prevTotalFromHistory(lines: readonly string[], tier: NightlyTier = 'full'): number | undefined {
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const row = JSON.parse(lines[i] ?? '') as { tier?: NightlyTier; counts?: { total?: unknown } };
      if (tierOf(row) !== tier) continue; // a tiered run is only compared with the same tier
      const t = row.counts?.total;
      if (typeof t === 'number') return t;
    } catch {
      /* skip corrupt line */
    }
  }
  return undefined;
}

/** Clock skew tolerated between the PC that writes a status and the Mac that reads it: up to this far in the future still reads as just written. */
export const FUTURE_SKEW_TOLERANCE_MS = 120_000;

/** `N h old` for an ISO time; `age unknown` when unparseable, `age unknown (timestamp in the future)` beyond FUTURE_SKEW_TOLERANCE_MS of skew (never reads as fresh); within it, `0 h old`. */
export function ageOf(iso: string, nowMs: number): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 'age unknown';
  if (t - nowMs > FUTURE_SKEW_TOLERANCE_MS) return 'age unknown (timestamp in the future)';
  return `${String(Math.round(Math.max(0, nowMs - t) / 3600_000))} h old`;
}

/** Age of a status: from finishedAt (startedAt while unfinished). */
export function ageText(s: NightlyStatus, nowMs: number): string {
  return ageOf(s.finishedAt || s.startedAt, nowMs);
}

/** One line telling a stale red from a live one; undefined when the sha is main HEAD (ahead 0). `ahead` undefined = unknown. */
export function staleRedNote(sha: string, finishedAt: string, ahead: number | undefined, nowMs: number): string | undefined {
  if (ahead === 0) return undefined;
  const short = sha.slice(0, 7);
  const age = ageOf(finishedAt, nowMs);
  const n = ahead === undefined ? '?' : String(ahead);
  return `  ${short} is ${age}, main is ${n} commit${ahead === 1 ? '' : 's'} ahead; ${short} is not main HEAD: rerun the failing files before treating this as live`;
}

/** Unique vitest test files named by the failing entries of a red precheck (tsc and e2e entries are skipped). */
export function precheckTestFiles(failing: readonly string[] | undefined): string[] {
  const out = new Set<string>();
  for (const f of failing ?? []) {
    const m = /^(\S+\.test\.ts)\b/.exec(f.trim());
    if (m?.[1]) out.add(m[1]);
  }
  return [...out];
}

/** Both shas and, after `rerun` (the named files on main; true = pass), a STALE or RED marker. undefined when no rerun applies. */
export function precheckRerunLine(preSha: string, mainSha: string, files: readonly string[], rerun: (files: readonly string[]) => boolean): string | undefined {
  if (preSha === mainSha || files.length === 0) return undefined;
  const ok = rerun(files);
  const head = `  precheck ${preSha.slice(0, 7)} vs main ${mainSha.slice(0, 7)}: rerun of ${String(files.length)} file${files.length === 1 ? '' : 's'} on main`;
  return ok ? `${head} PASSED: precheck is STALE (no longer applies)` : `${head} FAILED: precheck is still RED`;
}

/** Short sha of the newest commit that touched a spec file since the nightly sha, or undefined. */
export type TouchedSince = (file: string) => string | undefined;

/** Builds a TouchedSince from an injected git runner (args after `git`, returns stdout). A git failure means "unknown", never an error. */
export function makeTouchedSince(git: (args: readonly string[]) => string, nightlySha: string): TouchedSince {
  return (file) => {
    // Playwright reports the file relative to testDir.
    const path = file.startsWith('tests/') ? file : `tests/e2e/${file}`;
    try {
      const sha = git(['log', '-1', '--format=%H', `${nightlySha}..main`, '--', path]).trim();
      return /^[0-9a-f]{7,40}$/.test(sha) ? sha.slice(0, 7) : undefined;
    } catch {
      return undefined;
    }
  };
}

/** One ready S-brief line for an unrecorded red: spec, title, exact rerun, and the commit that touched the spec since the nightly (when known). */
export function briefLine(t: TestRef, since?: string): string {
  const path = t.file.startsWith('tests/') ? t.file : `tests/e2e/${t.file}`;
  return `spec ${path}${t.line ? `:${String(t.line)}` : ''} | title "${t.title}"${t.error ? ` | first error: ${t.error}` : ''}${otherErrorsNote(t)} | rerun \`pnpm e2e -- ${path}\`${since ? ` | commit since nightly: ${since}` : ''}`;
}

/**
 * Old statuses (written before dedupeByTitle kept `times`) list fewer entries than counts.failed. With the collected
 * results (same night) rebuild `failed`/`times` from them; without, mark the status so describeStatus says why the sums differ.
 * A status whose entries already carry `times` (or whose results do not account for the count) is left alone: a real gap still warns.
 */
export function reconcileStatus(s: NightlyStatus, results: Results | undefined): NightlyStatus {
  const total = s.counts?.failed;
  if (s.state !== 'red' || total === undefined) return s;
  const sum = (l: readonly TestRef[]): number => l.reduce((n, t) => n + (t.times ?? 1), 0);
  if (sum(s.failed) >= total || s.failed.some((t) => t.times !== undefined)) return s;
  if (results) {
    const rebuilt = dedupeByTitle(results.failed);
    // Older statuses stored the bare spec title; parseResults now keeps the describe path ("viewport 800x600 > title"),
    // so one old entry can stand for several rebuilt ones. Match by equality or by a "> title" suffix.
    const same = (old: TestRef, t: TestRef): boolean => old.file === t.file && (old.title === t.title || t.title.endsWith(` > ${old.title}`));
    if (sum(rebuilt) === total && s.failed.every((o) => rebuilt.some((t) => same(o, t)))) {
      const unrecorded = rebuilt.filter((t) => s.unrecorded.some((o) => same(o, t)));
      return { ...s, failed: rebuilt, unrecorded };
    }
    return s;
  }
  return { ...s, collapsedRepeatsUnknown: true };
}

/** Human lines for status output and later banners. Stale or not-run only warn (owner decision). */
export function describeStatus(s: NightlyStatus | undefined, nowMs: number, touchedSince?: TouchedSince): string[] {
  if (!s) return ['nightly e2e: no status recorded (not-run); run `pnpm nightly:submit` or install the schedule (`pnpm nightly:install`)'];
  const short = s.sha.slice(0, 7);
  const out: string[] = [];
  if (s.state === 'pending') out.push(`nightly e2e: pending for ${short} (job ${s.rawId}); \`pnpm nightly:collect\` fetches it`);
  else if (s.state === 'pass') out.push(`nightly e2e: pass at ${short} (${s.finishedAt}, ${ageText(s, nowMs)})`);
  else if (s.state === 'red') {
    const listed = s.failed.reduce((n, t) => n + (t.times ?? 1), 0);
    const total = s.counts?.failed ?? listed;
    const known = s.failed.filter((t) => !s.unrecorded.some((u) => u.file === t.file && u.title === t.title)).reduce((n, t) => n + (t.times ?? 1), 0);
    out.push(`nightly e2e: RED at ${short} (${ageText(s, nowMs)}): ${String(total)} failed in ${String(s.failed.length)} listed specs, ${String(total - known)} not recorded as known-red`);
    if (total !== listed && s.collapsedRepeatsUnknown) out.push(`  counts include collapsed repeats from an older status (${String(total)} counted, ${String(listed)} listed); run nightly:collect`);
    else if (total !== listed) out.push(`  WARNING: ${String(total)} failures counted but ${String(listed)} listed; the list is incomplete`);
    for (const t of s.failed) {
      const unrec = s.unrecorded.some((u) => u.file === t.file && u.title === t.title);
      const since = unrec ? touchedSince?.(t.file) : undefined;
      out.push(`  [${unrec ? 'NEW' : 'known-red'}] ${t.file}${t.line ? `:${String(t.line)}` : ''}: ${t.title}${t.times ? ` (x${String(t.times)})` : ''}${since ? ` (touched since: ${since})` : ''}`);
      if (t.error) out.push(`    error: ${t.error}`);
      if (unrec) out.push(`    brief: ${briefLine(t, since)}`);
    }
  } else out.push(`nightly e2e: not-run (${s.reason}) for ${short}`);
  // The died block already prints the log tail; show only collect lines it did not.
  const shown = new Set((s.diedBeforeReport ?? []).map((l) => l.trim()));
  const tailOnce = (s.collectTail ?? []).filter((l) => !shown.has(l.trim()));
  if (tailOnce.length) {
    out.push('  collect stderr tail:');
    for (const l of tailOnce) out.push(`    ${l}`);
  }
  if (s.diedBeforeReport?.length) for (const l of s.diedBeforeReport) out.push(`  ${l}`);
  const sum = summaryLine(s);
  if (sum) out.push(`  ${sum}`);
  if (s.counts && s.prevTotal !== undefined && s.counts.total < s.prevTotal) out.push(`  WARNING: ${String(s.counts.total)} specs ran, fewer than the previous run (${String(s.prevTotal)}); specs may be missing`);
  if (s.previewExited !== undefined) out.push(`  preview server exits: ${String(s.previewExited)}${s.previewExited ? ' (see e2e-server.log)' : ''}`);
  if (s.flaky.length) out.push(`  ${String(s.flaky.length)} flaky`);
  if (s.state !== 'pending' && isStale(s, nowMs)) out.push(`nightly e2e: STALE, older than ${String(STALE_HOURS)} h; treat as not-run (warning only)`);
  return out;
}

export const PREP_REASON_PREFIX = 'could not prepare the fix worktree: ';

/** The fix-prep failure reason (nightly-fix-prep.ts stores `could not prepare the fix worktree: <why>` as a blocker) on its own labelled line; empty when none. */
export function prepReasonLines(blockers: readonly string[]): string[] {
  const b = blockers.find((x) => x.startsWith(PREP_REASON_PREFIX));
  return b ? [`fix worktree prep failed: ${b.slice(PREP_REASON_PREFIX.length)}`] : [];
}

/** Newest-last history, trimmed to HISTORY_MAX lines. */
export function appendHistory(lines: readonly string[], s: NightlyStatus): string[] {
  return [...lines, JSON.stringify(s)].slice(-HISTORY_MAX);
}

export interface VerdictInput {
  /** Newest full run with no new reds (green or known-red only); undefined when none is recorded. */
  readonly greenSha?: string;
  /** `git merge-base --is-ancestor origin/main <greenSha>`: the green run is newer than origin/main (a plain fast-forward). */
  readonly originIsAncestor?: boolean;
  /** `git merge-base --is-ancestor <greenSha> origin/main`: the green run is already contained in origin/main. */
  readonly greenInOrigin?: boolean;
  /** `git rev-list --count origin/main..main`; undefined when unknown. */
  readonly ahead?: number;
  /** Committer date (ISO 8601) of the origin/main tip (`git log -1 --format=%cI origin/main`): the best local proxy for when origin/main last moved; no network. */
  readonly originCommitIso?: string;
  /** Clock for the age, epoch ms. */
  readonly nowMs?: number;
}

/** "origin/main last moved 2026-11-28 (4 days ago)"; hours under a day; undefined when the date is missing or unparsable. */
export function originAgeText(iso: string | undefined, nowMs: number | undefined): string | undefined {
  if (!iso || nowMs === undefined) return undefined;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return undefined;
  const hours = Math.max(0, Math.floor((nowMs - t) / 3_600_000));
  const days = Math.floor(hours / 24);
  const age = days >= 1 ? `${days} day${days === 1 ? '' : 's'} ago` : `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `origin/main last moved ${iso.slice(0, 10)} (${age})`;
}

/** The one line `pnpm nightly:status` prints first: last green full run, newer than origin/main or not, commits ahead, and the push blocker in words. */
export function verdictLine(i: VerdictInput): string {
  const age = originAgeText(i.originCommitIso, i.nowMs);
  const line = verdictBody(i);
  return age ? `${line}; ${age}` : line;
}

function verdictBody(i: VerdictInput): string {
  const ahead = i.ahead === undefined ? 'unknown number of' : String(i.ahead);
  if (!i.greenSha) return `verdict: no green full run recorded; main is ${ahead} commits ahead of origin/main; blocker: need a green full run before anything can be pushed`;
  const g = i.greenSha.slice(0, 7);
  const head = `verdict: last green full run ${g}`;
  if (i.originIsAncestor && !i.greenInOrigin) return `${head} is newer than origin/main; main is ${ahead} commits ahead; blocker: none, the push of ${g} can fast-forward origin/main`;
  if (i.greenInOrigin) return `${head} is not newer than origin/main (already contained in it); main is ${ahead} commits ahead; blocker: last green ${g} is older than origin/main; need a green full run on a newer commit`;
  return `${head} is not newer than origin/main (diverged); main is ${ahead} commits ahead; blocker: origin/main is not an ancestor of ${g}; need a green full run on a commit that contains origin/main`;
}
