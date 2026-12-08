/**
 * Wires `failuresFromJson` + `renderFailureSummary` (e2e-report.ts) into the router's end of run. A red e2e must show its
 * cause (spec file:line, first error lines, console errors), not only a stage. Pure core plus one thin fs reader.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { failuresFromJson, renderFailureSummary, skippedSmokeFromJson } from './e2e-report';

/** Pure: the summary text for a Playwright JSON report text; '' when it is unparseable or holds no failed or flaky test and no skipped @smoke test. */
export function summaryFromJsonText(text: string, opts: { readonly ranOn?: string } = {}): string {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return '';
  }
  if (typeof json !== 'object' || json === null) return '';
  const details = failuresFromJson(json as Parameters<typeof failuresFromJson>[0]);
  const skippedSmoke = skippedSmokeFromJson(json as Parameters<typeof skippedSmokeFromJson>[0]);
  return details.length === 0 && skippedSmoke.length === 0 ? '' : renderFailureSummary(details, { ...opts, skippedSmoke });
}

/** Candidate result files: the env override, then fetched PC results (`.scratch/remote-e2e/<id>/results.json`) newer than `sinceMs`. */
export function resultFiles(env: Readonly<Record<string, string | undefined>>, cwd: string, sinceMs: number): string[] {
  const out: string[] = [];
  const o = env['PLAYWRIGHT_JSON_OUTPUT_FILE'];
  if (o) out.push(o);
  const root = join(cwd, '.scratch', 'remote-e2e');
  if (existsSync(root)) {
    const fresh = readdirSync(root)
      .map((id) => join(root, id, 'results.json'))
      .filter((f) => existsSync(f) && statSync(f).mtimeMs >= sinceMs)
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
    if (fresh[0]) out.push(fresh[0]);
  }
  return out;
}

/** Pure: the summary of skipped @smoke tests only, for a green run; '' when there are none or the text is unparseable. */
export function greenSkippedSmoke(text: string): string {
  try {
    const skipped = skippedSmokeFromJson(JSON.parse(text) as Parameters<typeof skippedSmokeFromJson>[0]);
    return skipped.length === 0 ? '' : renderFailureSummary([], { skippedSmoke: skipped });
  } catch {
    return '';
  }
}

/** After a router run (a green exit prints only skipped @smoke tests): print the failure summary to `err` (exit 0 prints nothing). Never throws. Returns whether it printed. */
export function printFailureSummary(code: number, env: Readonly<Record<string, string | undefined>>, cwd: string, sinceMs: number, err: { write(s: string): unknown }, died?: () => string[]): boolean {
  try {
    for (const f of resultFiles(env, cwd, sinceMs)) {
      if (!existsSync(f)) continue;
      const text = readFileSync(f, 'utf8');
      // Exit 0: stay silent unless a @smoke test was skipped (Playwright exits 0 on skips); the exit code is never changed.
      const s = code === 0 ? greenSkippedSmoke(text) : summaryFromJsonText(text);
      if (s) {
        err.write(`${s}\n`);
        return true;
      }
    }
  } catch {
    /* the summary is a courtesy; the exit code stays the router's */
  }
  if (code === 0) return false;
  try {
    const d = died?.();
    if (d && d.length > 0) {
      err.write(`${d.join('\n')}\n`);
      return true;
    }
  } catch {
    /* same courtesy rule */
  }
  return false;
}

export const DIED_LOG_LINES = 20;

/** Meaning of the exit code of an e2e run that left no Playwright JSON report. */
export function exitHint(code: number | null): string {
  if (code === null) return 'no exit code (killed by a signal or timeout)';
  if (code === 137) return '137 = SIGKILL, usually the out-of-memory killer or a hard timeout';
  if (code === 143) return '143 = SIGTERM, the job was cancelled or timed out';
  if (code === 139) return '139 = SIGSEGV, the browser or node crashed';
  if (code === 124) return '124 = timeout(1) expired';
  if (code === 130) return '130 = SIGINT, interrupted';
  if (code === 127) return '127 = command not found';
  if (code === 126) return '126 = command not executable';
  if (code === 92) return '92 = bundle rejected on the PC (verify, sha256 or fetch failed; check the build output and the PC clone)';
  if (code === 93) return `93 = job lost: killed by the PC RAM sampler (MemAvailable under ${String(PC_SAMPLER_RAM_MB)} MB twice) or the PC job vanished; treat the run as lost`;
  if (code === 95) return '95 = PC busy: the lane lock, load or RAM wait timed out';
  if (code === 96) return '96 = PC frame preflight failed: the compositor is not producing frames';
  if (code === 97) return '97 = PC needs setup: lane clone missing or under 10 GB free disk';
  if (code === 98) return '98 = commit unknown on the PC (or a line filter was rejected by the router)';
  if (code === 99) return '99 = PC install failed (pnpm install or the .nvmrc Node version missing), or the run tested another sha than HEAD';
  if (code === 1) return '1 = the runner failed before Playwright wrote results (config, build, server start)';
  return `${String(code)} = unrecognised, see the log tail`;
}

export interface DiedInput {
  readonly exit: number | null;
  /** Raw log text (stdout and stderr); only the last DIED_LOG_LINES non-empty lines are kept. */
  readonly logText: string;
  readonly freeRamMb?: number;
  readonly freeDiskGb?: number;
  /** The caller's redactor (tools/ci/redact.ts). */
  readonly scrub: (s: string) => string;
}

/** PC job-script RAM sampler threshold (tools/ci/pc-job.ts: kills the job when MemAvailable stays under it twice, exit 93). */
export const PC_SAMPLER_RAM_MB = 1024;
/** PC watchdog RAM floor (tools/gpu-queue/ctl.py RAM_FLOOR_MB). */
export const PC_RAM_FLOOR_MB = 4096;

/**
 * Pure: names who ended a PC job from its last line `job end rc=<rc> after <s>s MemAvailable=<mb>MB` (written by job.sh's finish()).
 * The PC's MemAvailable is the one in that line; the "free RAM" of the died block is the Mac's own, never the PC's.
 */
export function namedKill(logText: string): string | undefined {
  const all = [...logText.matchAll(/job end rc=(\d+) after (\d+)s MemAvailable=(\d+)MB/g)];
  const m = all[all.length - 1];
  if (!m) return undefined;
  const rc = Number(m[1]);
  const secs = m[2] ?? '0';
  const mem = Number(m[3]);
  if (rc === 93) return `killed: ram sampler, PC MemAvailable under ${String(PC_SAMPLER_RAM_MB)} MB twice, after ${secs}s`;
  if (rc === 124) return `killed: wall-clock cap (timeout(1) hardSec) after ${secs}s`;
  if (rc !== 143) return undefined;
  if (mem < PC_RAM_FLOOR_MB) return `killed: SIGTERM after ${secs}s with ram floor ${String(mem)}MB<${String(PC_RAM_FLOOR_MB)}MB on the PC`;
  return `killed: SIGTERM from outside the job after ${secs}s, PC MemAvailable ${String(mem)} MB (not the RAM sampler, which exits 93, and not the wall-clock cap, which exits 124): a cancel, pueue stop or WSL restart`;
}

/** Pure: the "died before report" cause lines: headline, exit hint, free RAM and disk, then the last 20 redacted log lines. */
export function diedBeforeReport(i: DiedInput): string[] {
  const num = (v: number | undefined, unit: string): string => (v === undefined ? 'unknown' : `${String(Math.round(v))} ${unit}`);
  const tail = i.logText.split('\n').map((l) => l.trimEnd()).filter(Boolean).slice(-DIED_LOG_LINES).map((l) => i.scrub(l));
  const killed = namedKill(i.logText);
  return [
    'died before report: no Playwright JSON report was written',
    ...(killed ? [`  ${i.scrub(killed)}`] : []),
    `  exit: ${exitHint(i.exit)}`,
    `  Mac free RAM: ${num(i.freeRamMb, 'MB')}, free disk: ${num(i.freeDiskGb, 'GB')}`,
    tail.length > 0 ? `  last ${String(tail.length)} log lines:` : '  log: empty',
    ...tail.map((l) => `    ${l}`),
  ];
}
