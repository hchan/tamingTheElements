/**
 * Extra fallbacks of the PC gate (owner 2026-11-30), each logged through fallback-log.ts by id:
 *   red-classify     a red whose failing entries are all unit/repo spec files is re-run once in isolation (cpu-slot, never e2e,
 *                    never the PC queue); passes alone = flaky, fails alone = real, could not run = unknown.
 *   status-fallback  `pc:gate status` could not probe the PC in time: print the last cached state with its age.
 * Pure helpers plus the real rerun; the wiring lives in pc-gate.ts.
 */
import { spawn, spawnSync } from 'node:child_process';

export const STATUS_PROBE_TIMEOUT_MS = 15_000;
/** Isolated rerun cap: a hung vitest must not hold the tick. */
export const RERUN_TIMEOUT_MS = 10 * 60_000;

export type RedClass = { verdict: 'flaky' | 'real' | 'unknown'; specs: string[] };
/** Re-run these spec files once in isolation: true = pass, false = fail, undefined = could not run. */
export type Rerun = (specs: readonly string[]) => Promise<boolean | undefined>;

const UNIT_SPEC = /^(tests|src|tools)\/.+\.test\.ts$/;

/** The failing unit/repo spec files, or [] unless EVERY failing entry is one (a typecheck or e2e red is never reclassified). */
export function unitSpecs(failed: readonly string[]): string[] {
  const specs = [...new Set(failed.map((f) => f.replace(/^\.\//, '').replace(/:\d+(:\d+)?$/, '')))];
  return specs.length > 0 && specs.every((f) => UNIT_SPEC.test(f)) ? specs : [];
}

/** Verdict for a red; null when it is not an all-unit red or no rerun is available. */
export async function classifyRed(failed: readonly string[], rerun: Rerun | undefined): Promise<RedClass | null> {
  const specs = unitSpecs(failed);
  if (specs.length === 0 || !rerun) return null;
  let ok: boolean | undefined;
  try { ok = await rerun(specs); } catch { ok = undefined; }
  return { verdict: ok === undefined ? 'unknown' : ok ? 'flaky' : 'real', specs };
}

/** Exit code to verdict: ONLY 0 is a pass and 1 a fail; 75/76/77 (slot timeout, cancelled, fallback-not-full), 127, null and the rest cannot judge the specs. */
export const rerunOk = (code: number | null): boolean | undefined => (code === 0 ? true : code === 1 ? false : undefined);

/** The exact command: vitest on the specs inside the cpu-slot wrapper (corepack: pnpm is not on PATH). */
export const rerunArgv = (specs: readonly string[]): string[] => ['corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/cpu-slot.ts', '--', 'corepack', 'pnpm', 'exec', 'vitest', 'run', ...specs];
/** No cpu-fallback (it runs typecheck only and exits 0), wait for a slot under load, and a fallback pass is never a pass. */
export const RERUN_ENV = { TTE_CPU_FALLBACK_CMD: '', TTE_CPU_LOAD_WAIT: '1', TTE_REQUIRE_FULL_GATE: '1' } as const;

/** Run a command in its own process group; on timeout SIGTERM the whole group, then SIGKILL 2 s later. Resolves the exit code (null: killed, timed out or not started). */
export function runGrouped(argv: readonly string[], o: { cwd: string; env?: NodeJS.ProcessEnv; timeoutMs: number }): Promise<number | null> {
  return new Promise((res) => {
    const [cmd, ...args] = argv;
    const child = spawn(cmd ?? '', args, { cwd: o.cwd, env: o.env ?? process.env, detached: true, stdio: 'ignore' });
    const kill = (sig: NodeJS.Signals): void => { try { if (child.pid) process.kill(-child.pid, sig); } catch { /* gone */ } };
    let timedOut = false;
    const t = setTimeout(() => { timedOut = true; kill('SIGTERM'); setTimeout(() => kill('SIGKILL'), 2000).unref(); }, o.timeoutMs);
    child.on('error', () => { clearTimeout(t); res(null); });
    child.on('close', (code) => { clearTimeout(t); kill('SIGKILL'); res(timedOut ? null : code); });
  });
}

/** Real rerun: only when `repo` HEAD is the tested sha (else the same code cannot be run). */
export function realRerun(repo: string, sha: string | null): Rerun {
  return async (specs) => {
    const head = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).stdout.trim();
    if (!sha || head !== sha) return undefined;
    return rerunOk(await runGrouped(rerunArgv(specs), { cwd: repo, env: { ...process.env, ...RERUN_ENV }, timeoutMs: RERUN_TIMEOUT_MS }));
  };
}

export const classLabel = (c: RedClass): string =>
  `class=${c.verdict}${c.verdict === 'flaky' ? ' (passes alone)' : c.verdict === 'real' ? ' (fails alone)' : ' (rerun not possible)'}`;

/** Resolves with the promise, or `undefined` after `ms` (the timed-out promise is left to settle on its own, its rejection swallowed). */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | undefined> {
  p.catch(() => undefined);
  let timer: NodeJS.Timeout | undefined;
  const t = new Promise<undefined>((res) => { timer = setTimeout(() => res(undefined), ms); });
  return Promise.race([p, t]).finally(() => clearTimeout(timer));
}
