// Pure report helpers split out of e2e-route-remote.ts: fetch plan, server-trouble lines, run summary.
import { existsSync, readFileSync, statfsSync } from 'node:fs';
import { redact } from './redact';

const GIB = 1073741824;
/** Free-disk floors for the result fetch: under TRIM traces (*.zip) stay on the PC; under SKIP nothing is fetched. */
export const FETCH_TRIM_BELOW = 3 * GIB;
export const FETCH_SKIP_BELOW = 300 * 1048576;
export type FetchPlan = { skip: true } | { skip: false; capMb: number | undefined };
export const fetchPlan = (freeBytes: number | undefined): FetchPlan =>
  freeBytes === undefined || freeBytes >= FETCH_TRIM_BELOW ? { skip: false, capMb: undefined } : freeBytes < FETCH_SKIP_BELOW ? { skip: true } : { skip: false, capMb: 0 };
export const freeBytesOf = (dir: string): number | undefined => {
  try {
    const s = statfsSync(dir);
    return s.bavail * s.bsize;
  } catch {
    return undefined;
  }
};

export const FLAKE_SUMMARY = '.scratch/pc-flake-summary.json';
/** Where specs write screenshots on the PC when the caller set SHOT_DIR; fetched into out/fetch and copied to the local SHOT_DIR. */
export const PC_SHOT_DIR = '.scratch/pc-shots';
/** Per-job shot dir on the PC: PC_SHOT_DIR accumulates across runs, so each job writes and fetches only its own subdir. */
export const pcShotDir = (id: string): string => `${PC_SHOT_DIR}/${id}`;

const TROUBLE = /EXITED|unresponsive|gave up|port in use|parent gone/;
/** The preview-server log lines (tools/ci/e2e-server.ts) from this run that say the server itself had trouble: at most 10. */
export function serverTrouble(logText: string, sinceIso: string): string[] {
  return logText
    .split('\n')
    .filter((l) => /^\d{4}-\d\d-\d\dT/.test(l) && l.slice(0, 24) >= sinceIso && TROUBLE.test(l))
    .slice(0, 10);
}

/** After a failed run: print the preview server's trouble lines, if any (redacted). `file` may not exist. */
export function printServerTrouble(file: string, sinceIso: string, write: (s: string) => unknown): void {
  if (!existsSync(file)) return;
  const lines = serverTrouble(readFileSync(file, 'utf8'), sinceIso);
  if (lines.length > 0) write(redact(`preview server trouble during this run:\n${lines.map((l) => `  ${l}`).join('\n')}\n`));
}

export interface Summary {
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  durationMs: number;
  failures: { file: string; line: number; title: string; error: string }[];
}
type Json = Record<string, unknown>;
// eslint-disable-next-line no-control-regex -- matches the ESC byte of ANSI colour codes
const ANSI = /\u001b\[[0-9;]*m/g;
/** Summarise a Playwright JSON report. */
export function summarize(report: unknown): Summary {
  const r = (report ?? {}) as Json;
  const st = (r['stats'] ?? {}) as Record<string, number>;
  const out: Summary = { passed: st['expected'] ?? 0, failed: st['unexpected'] ?? 0, flaky: st['flaky'] ?? 0, skipped: st['skipped'] ?? 0, durationMs: Math.round(st['duration'] ?? 0), failures: [] };
  const walk = (suite: Json): void => {
    for (const spec of (suite['specs'] as Json[] | undefined) ?? []) {
      if (spec['ok'] !== false) continue;
      const tests = (spec['tests'] as Json[] | undefined) ?? [];
      const results = tests.flatMap((t) => (t['results'] as Json[] | undefined) ?? []);
      const bad = [...results].reverse().find((x) => x['error'] !== undefined) as Json | undefined;
      const msg = String(((bad?.['error'] ?? {}) as Json)['message'] ?? 'failed').replace(ANSI, '');
      const first = msg.split('\n').find((l) => l.trim() !== '') ?? 'failed';
      out.failures.push({ file: String(spec['file'] ?? '?'), line: Number(spec['line'] ?? 0), title: String(spec['title'] ?? '?'), error: first.trim() });
    }
    for (const s of (suite['suites'] as Json[] | undefined) ?? []) walk(s);
  };
  for (const s of (r['suites'] as Json[] | undefined) ?? []) walk(s);
  return out;
}
export const dur = (ms: number): string => {
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${String(Math.floor(s / 60))}m${String(s % 60).padStart(2, '0')}s` : `${String(s)}s`;
};

/** The per-run result lines: the pass/fail count line, then one line per failure. */
export const resultLines = (id: string, sha: string, lane: string, workers: number, sum: Summary, queueSec?: number): string[] => [
  `PC e2e ${id} ${sha.slice(0, 7)} ${lane} x${String(workers)}: ${String(sum.passed)} passed, ${String(sum.failed)} failed, ${String(sum.skipped)} skipped${sum.flaky ? `, ${String(sum.flaky)} flaky` : ''}, ${dur(sum.durationMs)}${queueSec === undefined ? '' : ` (queue ${String(queueSec)}s)`}\n`,
  ...sum.failures.map((f) => `  ${f.file}:${String(f.line)} ${f.title}: ${f.error}\n`),
];
