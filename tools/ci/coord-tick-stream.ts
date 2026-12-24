// Streamed coord:tick steps: each slow step runs under its own time limit and prints one progress line the moment it finishes,
// so a coordinator shell timeout still shows what was done (a hung step prints `<step>: timeout after Ns` and the tick goes on).
import { spawn } from 'node:child_process';
import type { StepResult } from './coord-tick';

export type AsyncRunner = (cmd: string, timeoutMs: number) => Promise<StepResult>;
export interface StreamStep {
  name: string;
  /** Per-step limit in ms; the default applies when absent. */
  timeoutMs?: number;
  /** The command, or a function of the results so far (slo:check takes the diagnose exit code). */
  cmd: string | ((got: ReadonlyMap<string, StepResult>) => string);
}

export const STREAM_STEP_TIMEOUT_MS = 60000;
/** Total budget for all streamed steps: each step limit is also capped by what is left (the old single-step cap). */
export const STREAM_TOTAL_MS = 600000;

/** Real async runner: `sh -c` in its own process group, killed as a group at the limit. */
export const runAsync: AsyncRunner = (cmd, timeoutMs) =>
  new Promise((resolve) => {
    const p = spawn('sh', ['-c', cmd], { detached: true, stdio: ['ignore', 'pipe', 'pipe'], timeout: timeoutMs + 1000 });
    let out = '';
    let done = false;
    const finish = (r: StepResult): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(r);
    };
    const timer = setTimeout(() => {
      try { if (p.pid) process.kill(-p.pid, 'SIGKILL'); } catch { /* already gone */ }
      finish({ code: 1, out, timedOut: true, timeoutMs });
    }, timeoutMs);
    p.stdout.on('data', (d: Buffer) => { out += d.toString(); });
    p.stderr.on('data', (d: Buffer) => { out += d.toString(); });
    p.on('error', (e) => finish({ code: 1, out: out + e.message }));
    p.on('close', (code) => finish({ code: code ?? 1, out }));
  });

const firstLine = (s: string): string => s.split('\n').find((l) => l.trim() !== '')?.trim() ?? '(no output)';

/** Runs the steps in order; `emit` gets one line per step as soon as it finishes. Returns results by cmd, for a cached Runner. */
export async function streamSteps(steps: readonly StreamStep[], run: AsyncRunner, emit: (line: string) => void, defaultMs = STREAM_STEP_TIMEOUT_MS, totalMs = STREAM_TOTAL_MS): Promise<Map<string, StepResult>> {
  const byName = new Map<string, StepResult>();
  const byCmd = new Map<string, StepResult>();
  const t0 = Date.now();
  for (const s of steps) {
    const timeoutMs = Math.max(1, Math.min(s.timeoutMs ?? defaultMs, totalMs - (Date.now() - t0)));
    const cmd = typeof s.cmd === 'string' ? s.cmd : s.cmd(byName);
    let guardTimer: ReturnType<typeof setTimeout> | undefined;
    const guard = new Promise<StepResult>((res) => {
      guardTimer = setTimeout(() => res({ code: 1, out: '', timedOut: true, timeoutMs }), timeoutMs + 50);
    });
    let r: StepResult;
    try { r = await Promise.race([run(cmd, timeoutMs), guard]); } catch (e) { r = { code: 1, out: String(e) }; }
    clearTimeout(guardTimer);
    byName.set(s.name, r);
    byCmd.set(cmd, r);
    emit(r.timedOut ? `${s.name}: timeout after ${String(timeoutMs / 1000)}s` : `${s.name}: ${r.code === 0 ? 'ok' : `exit ${String(r.code)}`} ${firstLine(r.out)}`);
  }
  return byCmd;
}
