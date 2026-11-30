/**
 * Opt-in PC offload of the unit gate for `gate:fast` (idea run-unit-gate-on-pc). Default unchanged: nothing here runs unless
 * `gate:fast --pc` or `TTE_GATE_FAST_PC=1` (always) / `=auto` (only when Mac load1 exceeds the core count) is set.
 * It ships the COMMITTED HEAD to the `cpu-short` lane as the same unit job pc-gate uses (kind gate, runs `gate:commit`, a superset
 * of gate:fast), waits, and prints `gate ran on: ...`. Unreachable or not-set-up PC (not a verdict) falls back to the Mac with the
 * reason printed; a red PC result is final (no Mac rerun). Uncommitted edits are not tested; the caller is told.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { newId } from './e2e-route-remote';
import { realPrepare, realQueue, type GateQueue } from './pc-gate';
import { NOT_RUN_RCS } from './pc-gate-logic';
import { classifyInfraFailure, infraFailureLine } from './infra-failure';
import { redact } from './redact';

type Env = Readonly<Record<string, string | undefined>>;
export const PC_WAIT_MS = 60 * 60_000;

/** Pure switch: `--pc` or env `1` always; env `auto` only above the core count. Default off. */
export function wantPc(argv: readonly string[], env: Env, load1: number, cores: number, remoteConfigured = false): boolean {
  if (argv.includes('--mac')) return false;
  if (argv.includes('--pc')) return true;
  const v = env['TTE_GATE_FAST_PC'];
  if (v === '0') return false;
  // PC first (owner, 2026-11-29): with a remote configured and no explicit setting, the PC is the default placement.
  return v === '1' || (v === 'auto' && load1 > cores) || (v === undefined && remoteConfigured);
}

/** `git config tte.remote` (or TTE_REMOTE) is set; worktrees share the main checkout's .git/config, so they inherit it. The value is never read out. */
export function remoteConfigured(repo: string, env: Env = process.env): boolean {
  if (env['TTE_REMOTE']?.trim()) return true;
  return spawnSync('git', ['config', '--get', 'tte.remote'], { cwd: repo, encoding: 'utf8' }).stdout.trim() !== '';
}

export interface PcDeps {
  queue: GateQueue;
  prepare: (sha: string, id: string, jobDir: string) => void;
  sha: string;
  dir: string;
  newId: () => string;
  out: (s: string) => void;
  now?: () => number;
}

/** After a failed PC job: fetch the log and say so when the cause is infrastructure (best effort, never changes the verdict). */
async function noteInfra(d: PcDeps, rawId: string): Promise<void> {
  try {
    const dest = join(d.dir, 'gate-pc', rawId, 'out');
    await d.queue.fetch(rawId, dest);
    const lg = join(dest, 'output.log');
    const sig = existsSync(lg) ? classifyInfraFailure(readFileSync(lg, 'utf8')) : undefined;
    if (sig) d.out(`${infraFailureLine(sig)}\n`);
  } catch { /* log unavailable: no classification */ }
}

/** Exit code of the PC run, or undefined when it did not run (caller falls back to the Mac). Never reruns a red. */
export async function runOnPc(d: PcDeps): Promise<number | undefined> {
  const fall = (why: string): undefined => {
    d.out(`gate ran on: Mac (fallback: ${why})\n`);
    return undefined;
  };
  try {
    if (!(await d.queue.ready())) return fall('PC or job server not usable');
    const id = d.newId();
    const jobDir = join(d.dir, 'gate-pc', id, 'job');
    mkdirSync(jobDir, { recursive: true });
    let rawId: string;
    try {
      d.prepare(d.sha, id, jobDir);
      rawId = await d.queue.submit(id, jobDir);
    } finally {
      rmSync(jobDir, { recursive: true, force: true });
    }
    d.out(`gate: submitted ${rawId} for ${d.sha.slice(0, 7)} (gate:commit of committed HEAD; uncommitted edits are not tested)\n`);
    const now = d.now ?? Date.now;
    const t0 = now();
    for (;;) {
      const rc = await d.queue.poll(rawId);
      if (rc !== undefined) {
        if (NOT_RUN_RCS.includes(rc)) return fall(`PC job not run, exit ${String(rc)}`);
        d.out(`gate ran on: PC (job ${rawId}, cpu-short lane) -> exit ${String(rc)}\n`);
        if (rc !== 0) await noteInfra(d, rawId);
        return rc === 0 ? 0 : 1;
      }
      if (now() - t0 > PC_WAIT_MS) {
        await d.queue.cancel(rawId).catch(() => undefined);
        return fall(`PC job over ${String(PC_WAIT_MS / 60_000)} min, cancelled`);
      }
    }
  } catch (e) {
    return fall(redact(e instanceof Error ? e.message : String(e)));
  }
}

export function realPcDeps(repo: string, env: Env = process.env): PcDeps {
  const sha = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).stdout.trim();
  return {
    queue: realQueue(env, repo), prepare: realPrepare(repo), sha, dir: join(repo, '.scratch'), newId: () => newId('unit'),
    out: (s) => process.stdout.write(redact(s)),
  };
}
export const repoRoot = (): string => resolve(import.meta.dirname, '../..');
