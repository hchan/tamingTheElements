/** `.scratch/gate-result.json`: the last gate run's verdict, written by gate:fast so the coordinator can queue without re-reading reports (idea gate-fast-result-file). */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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

/** Runs `run` and writes the result on every exit path (return or throw; a throw records exit 1 and rethrows). */
export async function withGateResult(cwd: string, gate: string, run: () => Promise<number>): Promise<number> {
  const startedMs = Date.now();
  let code = 1;
  try {
    code = await run();
    return code;
  } finally {
    writeGateResult(cwd, gate, code, startedMs);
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
