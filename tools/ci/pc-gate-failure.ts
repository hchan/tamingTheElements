/** PC gate failure parsing: log and gate-summary analysis behind the status failure detail (split from pc-gate-logic.ts, which re-exports it). Pure, no IO. */
import { SKIPPED_EXIT, SKIP_BUILD_FAILED, isCrashLine, logCrashes, logHasFinding } from './gate-pure';
import { clockStepLines } from './clock-step';
import { TEARDOWN_HANG_EXIT, VITEST_TEARDOWN_HANG } from './e2e-result';
import { stripAnsi } from './e2e-report';

/** Max lines of failure detail and of raw log tail kept in the status (idea pc-gate-status-failure-detail). */
export const FAILURE_DETAIL_MAX = 10;
export const LOG_TAIL_LINES = 40;
const DETAIL_LINE_MAX = 200;
const DETAIL_PATTERNS: readonly RegExp[] = [
  /^\s*\/?[\w@./-]+\.\w+:\d+:\d+\s+(?:error|warning)\b/, // eslint (unix formatter)
  /^\s*\d+:\d+\s+error\s+/, // eslint (stylish, line under a file header)
  /\berror TS\d+:/, // tsc
  /^\s*(?:FAIL|×|✗)\s+\S/, // vitest
  /^\s*(?:AssertionError|Error):\s*\S/, // vitest/playwright assertion line
  /^\s*\d+\)\s+\[[\w-]+\]\s+›\s+\S/, // playwright failure heading
  /^(?:FAILED|FLAKY)\s+\S+:\d+\s/, // router end-of-run summary (e2e-report.ts renderFailureSummary): spec file:line and title
  /^RUN ENDED WITHOUT A REPORTER SUMMARY/, // the same summary when the run died before the reporter finished
];
const clean = (raw: string): string => stripAnsi(raw).trimEnd();

/**
 * Pure: the first failing lines (lint file:line, tsc errors, vitest FAIL names, playwright failure headings) from a job
 * log, ANSI stripped, trimmed, redacted, de-duplicated, at most `max` lines. Empty when nothing matches. A stage that died
 * (logCrashes) leads when the log has no finding, else follows the findings.
 */
export function parseFailureDetail(log: string, redactFn: (s: string) => string, max = FAILURE_DETAIL_MAX): string[] {
  const out: string[] = [];
  let header = '';
  let afterError = false;
  for (const raw of log.split('\n')) {
    const line = clean(raw);
    // First error line under a summary entry's "  error:" label (renderFailureSummary), so the cause is stored, not only the spec.
    if (afterError && line.trim() && !/^\s*(?:none recorded)?$/.test(line)) {
      afterError = false;
      const t = redactFn(line.trim()).slice(0, DETAIL_LINE_MAX);
      if (!out.includes(t)) out.push(`error: ${t}`);
      if (out.length >= max) break;
      continue;
    }
    if (/^ {2}error:$/.test(line)) {
      afterError = true;
      continue;
    }
    if (/^\/?[\w@./-]+\.\w+$/.test(line)) { header = line; continue; }
    if (!DETAIL_PATTERNS.some((p) => p.test(line))) continue;
    const shown = /^\s*\d+:\d+\s+error/.test(line) && header ? `${header}:${line.trim()}` : line.trim();
    const t = redactFn(shown).slice(0, DETAIL_LINE_MAX);
    if (!out.includes(t)) out.push(t);
    if (out.length >= max) break;
  }
  const died = logCrashes(log).map((l) => redactFn(l)).filter((l) => !out.includes(l));
  return (logHasFinding(log) ? [...out, ...died] : [...died, ...out]).slice(0, max);
}

export const VITEST_FAIL_MAX = 20;
const VITEST_NAME_MAX = 160;

/**
 * Pure: one `FAIL <file>:<line> > <test name>` line per failing vitest test (a ` FAIL ` line plus the next `❯ file:line`
 * location in the same file), ANSI and `[stage] ` prefixes stripped, redacted, de-duplicated, capped at `max` with a final `+N more`.
 */
export function vitestFailures(log: string, redactFn: (s: string) => string, max = VITEST_FAIL_MAX): string[] {
  const found: { file: string; name: string; line: string }[] = [];
  let open: { file: string; name: string; line: string } | null = null;
  for (const raw of log.split('\n')) {
    const l = clean(raw).replace(/^\[[\w-]+\] /, '');
    const f = /^\s*FAIL\s+(\S+?)(?: > (.+))?$/.exec(l);
    if (f) {
      open = { file: f[1] ?? '', name: (f[2] ?? '').trim(), line: '' };
      found.push(open);
      continue;
    }
    const loc = /^\s*❯\s+(\S+?):(\d+)(?::\d+)?\s*$/.exec(l);
    if (loc && open && !open.line && open.file === loc[1]) open.line = loc[2] ?? '';
  }
  const lines: string[] = [];
  for (const t of found) {
    const text = redactFn(`FAIL ${t.file}${t.line ? `:${t.line}` : ''}${t.name ? ` > ${t.name.slice(0, VITEST_NAME_MAX)}` : ''}`);
    if (!lines.includes(text)) lines.push(text);
  }
  return lines.length > max ? [...lines.slice(0, max), `+${String(lines.length - max)} more`] : lines;
}

/** The last `n` non-empty log lines, ANSI stripped and redacted. */
export function logTail(log: string, redactFn: (s: string) => string, n = LOG_TAIL_LINES): string[] {
  return log.split('\n').map(clean).filter((l) => l.trim() !== '').slice(-n).map((l) => redactFn(l).slice(0, DETAIL_LINE_MAX));
}

export const CAUSE_NO_VITEST_SUMMARY = 'log ended without a vitest summary';

/** A vitest run started (RUN header or test-file progress) but no `Test Files` summary line followed: the job died or was cut off mid-run. */
export function logCause(log: string): string | null {
  const text = stripAnsi(log);
  const started = /^\s*RUN\s+v\d/m.test(text) || /^\s*(?:✓|×|❯)\s+\S+\.test\.ts/m.test(text);
  return started && !/^\s*Test Files\s/m.test(text) ? CAUSE_NO_VITEST_SUMMARY : null;
}

/** One stage of a gate run as recorded in gate-summary.json (per-stage timing, exit code, first error). */
export type StageInfo = { name: string; ok: boolean; exit: number; sec: number; firstError: string; failingFiles: string[] };
export type SummaryInfo = { complete: boolean; running: string[]; stages: StageInfo[]; freeRamMb: number; freeDiskGb: number };

/** Parse a fetched gate-summary.json; null when absent or unreadable. Older summaries (no `complete`) count as complete. */
export function parseSummary(text: string): SummaryInfo | null {
  try {
    const j = JSON.parse(text) as { complete?: unknown; running?: unknown; steps?: unknown; freeRamMb?: unknown; freeDiskGb?: unknown };
    if (!Array.isArray(j.steps)) return null;
    const num = (v: unknown, d: number): number => (typeof v === 'number' ? v : d);
    const stages = (j.steps as Record<string, unknown>[]).map((st) => ({
      name: String(st['name'] ?? '?'), ok: st['ok'] === true, exit: num(st['exit'], st['ok'] === true ? 0 : 1), sec: num(st['sec'], 0),
      firstError: typeof st['firstError'] === 'string' ? st['firstError'] : '',
      failingFiles: Array.isArray(st['failingFiles']) ? (st['failingFiles'] as unknown[]).map(String) : [],
    }));
    return { complete: j.complete !== false, running: Array.isArray(j.running) ? j.running.map(String) : [], stages, freeRamMb: num(j.freeRamMb, -1), freeDiskGb: num(j.freeDiskGb, -1) };
  } catch {
    return null;
  }
}

export const CAUSE_DIED_BEFORE_SUMMARY = 'died before summary';
export const NO_TEST_LINES = 'log has no test lines: the run likely died before vitest printed';
const EMPTY_LOG_TAIL_LINES = 20;
const EXIT_HINT: Record<number, string> = { 124: 'timeout (hard limit)', 137: 'SIGKILL', 143: 'SIGTERM (cancelled or killed)', 93: 'killed for low memory', 95: 'PC busy', 97: 'PC disk low' };

export type FailureInfo = {
  detail: string[]; tail: string[]; cause: string | null; stage: string | null; exitCode: number; rawId: string | null;
  /** Per-stage timing lines ("lint ok 12.3 s"), from gate-summary.json; absent when none was fetched. */
  stages?: string[];
  /** Free RAM/disk and exit-code hint when the run died before a final summary. */
  died?: string | null;
  /** Sha the failing job tested (absent in statuses written before the label existed). */
  sha?: string | null;
  /** Last lines of the failing stage's own output (or NO_STAGE_OUTPUT); absent in older statuses. */
  stageTail?: string[];
  /** `log ended without summary after <last line>` + exit code and elapsed seconds, when no failing-test or summary line was found. */
  noSummary?: string;
  /** `clock stepped back|forward N s during <stage>` lines from the job log (a step explains a false red). */
  clock?: string[];
};

export const NEVER_STARTED_STAGE = 'none (never started)';

/**
 * Pure: when rc is 95 and the log holds the job guard's `PC busy: ...` line, a cause naming the guard, its load/RAM reading and
 * how long it waited (from the `job end rc=95 after Ns` line). Null for any other log.
 */
export function busyGuardCause(log: string, rc: number): string | null {
  if (rc !== 95) return null;
  const text = stripAnsi(log);
  const m = /^PC busy: (load \d+, MemAvailable \d+ kB|lock wait timed out)/m.exec(text);
  if (!m) return null;
  const after = /job end rc=95 after (\d+)s/.exec(text);
  return `never started: PC busy (${m[1] ?? ''}), gave up${after ? ` after ${after[1] ?? ''} s` : ''}; no stage ran`;
}

export const STAGE_TAIL_LINES = 20;
export const NO_STAGE_OUTPUT = 'log has no stage output';

/**
 * Pure: the last `n` lines of one stage's output from a gate job log (gate.ts prints each line as `[stage] text`),
 * ANSI stripped, redacted, prefix removed. The fallback line when the log has none (cut before the stage ran).
 */
export function stageOutputTail(log: string, stage: string | null, redactFn: (s: string) => string = (s) => s, n = STAGE_TAIL_LINES): string[] {
  if (!stage) return [NO_STAGE_OUTPUT];
  const prefix = `[${stage}] `;
  const lines: string[] = [];
  for (const raw of log.split('\n')) {
    const l = clean(raw);
    if (l.startsWith(prefix)) lines.push(redactFn(l.slice(prefix.length)));
  }
  return lines.length > 0 ? lines.slice(-n) : [NO_STAGE_OUTPUT];
}

const stageLine = (s: StageInfo): string => (s.exit === SKIPPED_EXIT && !s.ok ? `${s.name} ${SKIP_BUILD_FAILED}` : `${s.name} ${s.ok ? 'ok' : `FAIL exit ${String(s.exit)}`} ${String(s.sec)} s`);

/** Everything the status stores about a red job: parsed detail, last 40 log lines, a named cause, the stage, exit code and raw job id. */
export function analyzeFailure(log: string, rc: number, stage: string | null, rawId: string | null, redactFn: (s: string) => string, summary: SummaryInfo | null = null): FailureInfo {
  let detail = parseFailureDetail(log, redactFn);
  const vt = vitestFailures(log, redactFn);
  if (vt.length > 0) detail = [...detail.filter((d) => !/^(?:FAIL|×|✗)\s/.test(d) && !isCrashLine(d)), ...vt, ...detail.filter(isCrashLine)];
  const tail = logTail(log, redactFn);
  const info: FailureInfo = { detail, tail, cause: logCause(log), stage, exitCode: rc, rawId };
  info.stageTail = stageOutputTail(log, stage, redactFn);
  const clock = clockStepLines(stripAnsi(log));
  if (clock.length > 0) info.clock = clock;
  if (detail.length === 0 && !/^\s*Test Files\s/m.test(stripAnsi(log))) {
    const sec = summary ? (summary.stages.find((st) => st.name === stage)?.sec ?? summary.stages.reduce((a, st) => a + st.sec, 0)) : null;
    info.noSummary = `log ended without summary after ${tail[tail.length - 1] ?? '(empty log)'}; exit ${String(rc)}, elapsed ${sec === null ? '?' : String(sec)} s`;
  }
  if (summary) {
    info.stages = summary.stages.map(stageLine);
    for (const st of summary.stages) if (!st.ok && st.firstError) {
      const t = `${st.name}: ${redactFn(st.firstError)}`;
      if (!info.detail.includes(t) && info.detail.length < FAILURE_DETAIL_MAX) info.detail.push(t);
    }
    if (!summary.complete) {
      info.stage = summary.running[0] ?? info.stage;
      info.cause = `${CAUSE_DIED_BEFORE_SUMMARY} (running: ${summary.running.join('+') || '?'})`;
    }
  } else if (rc !== 0 && detail.length === 0 && !/^\s*Test Files\s/m.test(log)) {
    info.cause = info.cause ?? `${CAUSE_DIED_BEFORE_SUMMARY} (no gate-summary.json fetched)`;
  }
  const busy = busyGuardCause(log, rc);
  if (busy) {
    // The PC job's own guard (pc-job.ts) gave up before any stage ran: not a crash, so no "died" cause and no stage.
    info.cause = busy;
    info.stage = NEVER_STARTED_STAGE;
    info.noSummary = undefined;
    info.stageTail = undefined;
    info.died = null;
  }
  if (rc === TEARDOWN_HANG_EXIT) info.cause = VITEST_TEARDOWN_HANG;
  if (info.cause?.startsWith(CAUSE_DIED_BEFORE_SUMMARY)) {
    const bits = [EXIT_HINT[rc] ?? `exit ${String(rc)}`];
    if (summary && summary.freeRamMb >= 0) bits.push(`free RAM ${String(summary.freeRamMb)} MB`);
    if (summary && summary.freeDiskGb >= 0) bits.push(`free disk ${String(summary.freeDiskGb)} GB`);
    info.died = bits.join(', ');
  }
  return info;
}

/** Lines `pc:gate status`/coord:show print for a red: stage, exit code, cause, timing, parsed detail (or the log tail when none), then the log command. */
export function failureLines(info: FailureInfo | null): string[] {
  if (!info) return [];
  const head = `stage ${info.stage ?? '?'} exit ${String(info.exitCode)}${info.cause ? `: ${info.cause}` : ''}`;
  const out = [head];
  if (info.died) out.push(`  ${info.died}`);
  if (info.clock) out.push(...info.clock.map((l) => `  ${l}`));
  if (info.stages && info.stages.length > 0) {
    out.push(`  stages: ${info.stages.join('; ')}`);
    const bad = info.stages.filter((l) => l.split(' ')[1] !== 'ok').map((l) => l.split(' ')[0] ?? l);
    if (bad.length > 0) out.push(`  failed stages (${String(bad.length)}): ${bad.join(', ')}`);
  }
  out.push(...info.detail.map((l) => `  ${l}`));
  if (info.noSummary) out.push(`  ${info.noSummary}`);
  if (info.detail.length === 0) {
    out.push(`  ${NO_TEST_LINES}`);
    const t = info.tail.slice(-EMPTY_LOG_TAIL_LINES);
    out.push(...(t.length > 0 ? t.map((l) => `  | ${l}`) : ['  | (log is empty)']));
  }
  if (info.stageTail && info.stageTail.length > 0) out.push(`  ${info.stage ?? '?'} output:`, ...info.stageTail.map((l) => `  > ${l}`));
  if (info.rawId) out.push(`  full log: pnpm gpu:log ${info.rawId}`);
  return out;
}

/** Label above a failure list: which job and sha it came from, so an old run's reds are not read as the pending sha's. */
export function failureLabel(info: FailureInfo | null): string | null {
  if (!info) return null;
  return `failures from ${info.rawId ?? '?'} on ${info.sha ? info.sha.slice(0, 7) : '?'}`;
}
