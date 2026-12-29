/** Step runners for the gate (sync, async, concurrent); split out of gate.ts, which re-exports the public names. */
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { join } from 'node:path';
import { clockStepLine } from './clock-step';
import { rerunCandidates } from './gate-rerun';
import { hangIdleSec, vitestHangVerdict } from './vitest-teardown-hang';

/**
 * Vitest worker cap under machine load: when load1 is above the core count, step children get `VITEST_MAX_WORKERS` (a quarter
 * of the cores, at least 2) so the gate stops fighting other agents for CPU. It only changes how many files run at once, not
 * which tests run or what they assert. An explicit `VITEST_MAX_WORKERS` is kept.
 */
export function loadEnv(env: NodeJS.ProcessEnv = process.env, load1: number = loadavg()[0] ?? 0, cores: number = cpus().length): NodeJS.ProcessEnv {
  if (env['VITEST_MAX_WORKERS'] || !(load1 > cores)) return env;
  return { ...env, VITEST_MAX_WORKERS: String(Math.max(2, Math.floor(cores / 4))) };
}

/**
 * Lone-red rerun: when the vitest step failed in 1-2 test files, run just those files once more. Returns the files when they
 * pass on rerun (the caller then treats the step as green; FLAKY is logged), otherwise null (fail as before).
 */
export function rerunLoneRed(cwd: string, step: string, code: number, out: string, log: (s: string) => void): string[] | null {
  const files = rerunCandidates(step, code, out);
  if (!files.length) return null;
  log(`gate:commit: ${step} red in ${files.join(', ')}; rerunning once ...`);
  const r = spawnSync('corepack', ['pnpm', 'exec', 'vitest', 'run', '--project', 'core', '--project', 'repo', ...files], { cwd, encoding: 'utf8', maxBuffer: 1 << 28, env: loadEnv() });
  if (r.status !== 0) return null;
  for (const f of files) log(`FLAKY (passed on rerun): ${f}`);
  try {
    mkdirSync(join(cwd, '.scratch'), { recursive: true });
    appendFileSync(join(cwd, '.scratch', 'gate-flaky.log'), files.map((f) => `${new Date().toISOString()} ${f}\n`).join(''));
  } catch { /* evidence only */ }
  return files;
}

/** `out` is empty for an inherited-stdio step, apart from the line naming the signal that killed it. */
export const runStep = (cwd: string, step: string, quiet: boolean): { code: number; sec: number; tail: string; out: string; clock: string | null } => {
  const t0 = performance.now();
  const w0 = Date.now();
  const r = spawnSync('corepack', ['pnpm', 'run', step], { cwd, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit', maxBuffer: 1 << 28, env: loadEnv() });
  const died = r.signal ? `gate: ${step} killed by ${r.signal}` : '';
  if (died && !quiet) console.log(died);
  const out = [quiet ? `${r.stdout}${r.stderr}`.trim() : '', died].filter(Boolean).join('\n');
  const tail = out.split('\n').slice(-30).join('\n');
  return { code: r.status ?? 1, sec: Math.round((performance.now() - t0) / 100) / 10, tail, out, clock: clockStepLine(Date.now() - w0, performance.now() - t0, step) };
};

export interface StepResult {
  code: number;
  sec: number;
  tail: string;
  out: string;
  /** `clock stepped back|forward N s during <stage>` when the wall clock moved against the monotonic one. */
  clock: string | null;
}
export const PNPM_RUN = ['corepack', 'pnpm', 'run'];
export const CONCURRENT = ['lint', 'test'] as const;

/** Async step runner: output is buffered (so concurrent steps never interleave). */
export function runStepAsync(cwd: string, step: string, run: readonly string[] = PNPM_RUN, argv?: readonly string[], onChunk?: (chunk: string) => void): { done: Promise<StepResult>; kill: () => void } {
  const t0 = performance.now();
  const w0 = Date.now();
  const cmd = argv ?? [...run, step];
  const child = spawn(cmd[0] as string, cmd.slice(1), { cwd, stdio: ['ignore', 'pipe', 'pipe'], detached: true, env: loadEnv() });
  const chunks: Buffer[] = [];
  const take = (d: Buffer): void => {
    chunks.push(d);
    // Live tee (job log, per-step log file): a run killed mid-step still leaves its output behind.
    try { onChunk?.(d.toString('utf8')); } catch { /* streaming is evidence only */ }
  };
  child.stdout.on('data', take);
  child.stderr.on('data', take);
  let killed = false;
  let hang = false;
  let lastOut = Date.now();
  child.stdout.on('data', () => { lastOut = Date.now(); });
  child.stderr.on('data', () => { lastOut = Date.now(); });
  // Vitest teardown hang: summary printed, all passed, process alive and silent: end the stage early with a named reason.
  const hangSec = hangIdleSec(process.env['TTE_VITEST_HANG_IDLE_SEC']);
  const watch = step === 'test'
    ? setInterval(() => {
        const idleSec = Math.floor((Date.now() - lastOut) / 1000);
        const v = vitestHangVerdict(Buffer.concat(chunks).toString('utf8'), idleSec, hangSec);
        if (v.kind !== 'teardown-hang-pass') return;
        hang = true;
        take(Buffer.from(`\ngate: ${v.reason}: summary showed every test file passed, no output for ${idleSec} s; ending the stage as pass\n`));
        kill();
        setTimeout(() => { try { if (child.pid) process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ } }, 30_000).unref();
      }, Math.min(5000, Math.max(200, hangSec * 250)))
    : undefined;
  watch?.unref();
  const kill = (): void => {
    killed = true;
    try {
      if (child.pid) process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  };
  const done = new Promise<StepResult>((resolveDone) => {
    const fin = (code: number | null, signal?: NodeJS.Signals | null): void => {
      // Our own fail-fast or teardown-hang kill is not a crash of the step.
      if (signal && !killed && !hang) take(Buffer.from(`\ngate: ${step} killed by ${signal}\n`));
      const out = Buffer.concat(chunks).toString('utf8');
      const tail = out.trim().split('\n').slice(-30).join('\n');
      if (watch) clearInterval(watch);
      resolveDone({ code: hang ? 0 : killed ? 143 : (code ?? 1), sec: Math.round((performance.now() - t0) / 100) / 10, tail, out, clock: clockStepLine(Date.now() - w0, performance.now() - t0, step) });
    };
    child.on('error', () => fin(1));
    child.on('close', fin);
  });
  return { done, kill };
}

/**
 * Runs steps concurrently and calls `emit` with each step's buffered output in the given order.
 * Fail-fast (kills the others on the first failure) unless keepGoing; killed steps are reported with code 143.
 */
export async function runConcurrent(
  cwd: string,
  steps: readonly string[],
  keepGoing: boolean,
  emit: (step: string, r: StepResult) => void,
  run: readonly string[] = PNPM_RUN,
  overrides: Readonly<Record<string, readonly string[]>> = {},
  onChunk?: (step: string, chunk: string) => void,
): Promise<{ name: string; sec: number; code: number; tail: string }[]> {
  const jobs = steps.map((s) => runStepAsync(cwd, s, run, overrides[s], onChunk ? (c) => onChunk(s, c) : undefined));
  let failFast = false;
  const settled = jobs.map((j) =>
    j.done.then((r) => {
      if (r.code !== 0 && !keepGoing && !failFast) {
        failFast = true;
        for (const o of jobs) if (o !== j) o.kill();
      }
      return r;
    }),
  );
  const out: { name: string; sec: number; code: number; tail: string }[] = [];
  for (const [i, p] of settled.entries()) {
    const r = await p;
    const name = steps[i] as string;
    emit(name, r);
    out.push({ name, sec: r.sec, code: r.code, tail: r.tail });
  }
  return out;
}
