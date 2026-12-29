/** `.scratch/gate-result.json`: the last gate run's verdict, written by gate:fast so the coordinator can queue without re-reading reports (idea gate-fast-result-file). */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crashLine } from './gate-pure';

export interface GateResult {
  gate: string;
  sha: string;
  exit: number;
  startedAt: string;
  finishedAt: string;
  dirty: boolean;
  /** Optional red detail (failing file:line or step); absent in old files and on green. */
  detail?: string;
}

/** Pure: builds the result; the clock is injected (ms since epoch). */
export function buildGateResult(i: { gate: string; sha: string; exit: number; startedMs: number; now: () => number; dirty: boolean; detail?: string }): GateResult {
  const r: GateResult = { gate: i.gate, sha: i.sha, exit: i.exit, startedAt: new Date(i.startedMs).toISOString(), finishedAt: new Date(i.now()).toISOString(), dirty: i.dirty };
  if (i.detail !== undefined) r.detail = i.detail;
  return r;
}

/** A result is stale when it was produced on another commit than HEAD. */
export function isStale(result: Pick<GateResult, 'sha'>, headSha: string): boolean {
  return result.sha !== headSha;
}

/** Pure: `step` plus the first file:line found in a failing step's output (tsc `f(1,2)`, vitest/stack `f:1:2`, eslint stylish path then `1:2 error`); just the step name when none. */
export function redDetail(step: string, output: string, exitCode?: number): string {
  const died = crashLine(step, output, exitCode);
  if (died) return died;
  const file = '([\\w./@-]+\\.(?:tsx?|mts|cts|[cm]?js|json|md))';
  const direct = new RegExp(`${file}(?:\\((\\d+),\\d+\\)|:(\\d+)(?::\\d+)?)`).exec(output);
  if (direct) return `${step} ${direct[1]}:${direct[2] ?? direct[3]}`;
  let path: string | undefined;
  for (const line of output.split('\n')) {
    const p = new RegExp(`^\\s*${file}\\s*$`).exec(line);
    if (p) path = p[1];
    else if (path) {
      const l = /^\s+(\d+):\d+\s+(?:error|warning)\b/.exec(line);
      if (l) return `${step} ${path}:${l[1]}`;
    }
  }
  return step;
}

/** Pure: detail for the first failing `--- step ---` block of a gate:fast report; undefined when the report has none. */
export function redDetailFromReport(report: string): string | undefined {
  const m = /^--- (.+) ---\n([\s\S]*?)(?=^--- .+ ---$|^ {2}(?:ok|FAIL) |(?![\s\S]))/m.exec(report);
  return m ? redDetail(m[1] as string, m[2] as string) : undefined;
}

/** Runs `run` and writes the result on every exit path (return or throw; a throw records exit 1 and rethrows). `detail` is asked only on a non-zero exit. */
export async function withGateResult(cwd: string, gate: string, run: () => Promise<number>, detail?: () => string | undefined): Promise<number> {
  const startedMs = Date.now();
  let code = 1;
  try {
    code = await run();
    return code;
  } finally {
    writeGateResult(cwd, gate, code, startedMs, code !== 0 ? detail?.() : undefined);
  }
}

/** Writes `.scratch/gate-result.json` under `cwd`; never throws (gate exit codes must not change), but a failed write prints one stderr line. */
export function writeGateResult(cwd: string, gate: string, exit: number, startedMs: number, detail?: string): void {
  try {
    const git = (a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8' });
    const r = buildGateResult({ gate, sha: git(['rev-parse', 'HEAD']).trim(), exit, startedMs, now: Date.now, dirty: git(['status', '--porcelain']).trim() !== '', detail });
    mkdirSync(join(cwd, '.scratch'), { recursive: true });
    writeFileSync(join(cwd, '.scratch', 'gate-result.json'), JSON.stringify(r, null, 2) + '\n');
  } catch (e) {
    process.stderr.write(`gate-result: could not write .scratch/gate-result.json: ${e instanceof Error ? e.message : String(e)}\n`);
  }
}
