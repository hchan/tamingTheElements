/** Real job prep for the PC gate (split from pc-gate.ts to keep it small): a clean detached worktree of `sha`, bundle, unit-lane job scripts. */
import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CtlError, queueClient, userToken, type AheadClient, type RawLane } from '../gpu-queue/client';
import { defaultRemote } from './e2e-route-remote';
import { remoteAlias } from './redact';
import { withTimeout } from './pc-gate-fallbacks';
import { renderJob, type JobSpec } from './pc-job';
import { lanesSerial } from './pc-lane-concurrency';
import { planSource } from './pc-snapshot';

/** Exit code recorded for a submit/collect that could not reach the PC (not a verdict). */
export const NOT_RUN_UNREACHABLE = 94;
export const POLL_TIMEOUT_MS = 20_000;
/** Every other PC call (ready, submit, fetch, cancel, queued) is aborted after this long. */
export const CALL_TIMEOUT_MS = 60_000;
export const SUMMARY_FETCH = '.git/tte-gate/gate-summary.json';
export const GATE_LOGS_FETCH = '.git/tte-gate/gate-logs';

export const git = (cwd: string, args: string[]): string => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`git ${args[0] ?? ''} failed`);
  return r.stdout.trim();
};

/** The reserved gate job waits up to 40 min for unit.lock. */
export const GATE_LOCK_WAIT_SEC = 40 * 60;

type Prepare = (sha: string, id: string, jobDir: string, fast?: boolean, fastBase?: string) => void;

/** Real job prep: a clean detached worktree of `sha` (so the snapshot is committed state only), bundle, unit-lane job scripts. */
export function realPrepare(repo: string, opts: { reserved?: boolean } = {}): Prepare {
  return (sha, id, jobDir, fast, fastBase) => {
    const wt = join(repo, '.scratch', 'pc-gate-wt');
    spawnSync('git', ['worktree', 'remove', '--force', wt], { cwd: repo });
    rmSync(wt, { recursive: true, force: true });
    git(repo, ['worktree', 'prune']);
    git(repo, ['worktree', 'add', '--detach', wt, sha]);
    try {
      const source = planSource(wt, id, { outDir: jobDir });
      const spec: JobSpec = {
        id, lane: 'unit', kind: 'gate', tree: source.tree, ...(opts.reserved ? { reserved: true, waitSec: GATE_LOCK_WAIT_SEC } : {}), ...(fast ? { fast: true, ...(fastBase ? { fastBase } : {}) } : {}), command: [], env: {}, fetch: [SUMMARY_FETCH, GATE_LOGS_FETCH], preflight: false,
        source: { sha: source.sha, ...(source.ref ? { ref: source.ref } : {}), ...(source.sha256 ? { sha256: source.sha256 } : {}) },
      };
      const { jobSh, startSh } = renderJob(spec, { concurrent: !lanesSerial(process.env, repo) });
      writeFileSync(join(jobDir, 'job.sh'), jobSh, { mode: 0o755 });
      writeFileSync(join(jobDir, 'start.sh'), startSh, { mode: 0o755 });
      writeFileSync(join(jobDir, 'meta.json'), `${JSON.stringify({ id, lane: 'unit', sha: source.sha, bytes: source.bytes, kind: 'gate', ...(fast ? { fast: true } : {}) })}\n`);
    } finally {
      spawnSync('git', ['worktree', 'remove', '--force', wt], { cwd: repo });
    }
  };
}

/** Rejects with an unreachable-looking CtlError when `p` has not settled after `ms`, so a hung ssh call cannot stall the tick. */
export function abortAfter<T>(p: Promise<T>, ms: number): Promise<T> {
  p.catch(() => undefined);
  let timer: NodeJS.Timeout | undefined;
  const t = new Promise<never>((_, rej) => { timer = setTimeout(() => { rej(new CtlError(`PC call timed out after ${String(ms / 1000)} s (ssh unreachable)`, NOT_RUN_UNREACHABLE)); }, ms); });
  return Promise.race([p, t]).finally(() => clearTimeout(timer));
}

/** The queue calls the gate needs; the real one wraps QueueClient, tests pass a fake. */
export interface GateQueue {
  /** False when the PC or its job server is not usable (token missing, unreachable, too old). */
  ready(): Promise<boolean>;
  submit(id: string, jobDir: string, priority?: 'normal' | 'high' | 'top'): Promise<string>;
  /** Job exit code once final, undefined while still queued or running. Throws when the PC is unreachable. */
  poll(rawId: string): Promise<number | undefined>;
  fetch(rawId: string, dest: string): Promise<void>;
  cancel(rawId: string, reason?: string): Promise<void>;
  /** True when the job is still waiting behind others in its lane (not executing). Absent or throwing: unknown, treated as not queued. */
  queued?(rawId: string): Promise<boolean>;
  /** Jobs waiting ahead of the job in its lane (0 = executing or next). Used by `status` to show the live place. */
  ahead?(rawId: string): Promise<number>;
  /** The server's own state for the job; preferred over `queued` when present. */
  state?(rawId: string): Promise<'queued' | 'running' | 'final' | 'missing'>;
  /** The server's exact state string (done, failed, cancelled, lost, ...), undefined when no row. */
  rawState?(rawId: string): Promise<string | undefined>;
}

/** The real queue: the cpu-short lane through the job server client. poll() never blocks longer than POLL_TIMEOUT_MS. */
export function realQueue(env: Readonly<Record<string, string | undefined>>, repo: string, lane: RawLane = 'cpu-short'): GateQueue {
  const alias = remoteAlias(env, repo);
  const sink = { write: (): boolean => true } as unknown as NodeJS.WritableStream;
  let client: AheadClient | undefined;
  const q = (): AheadClient => {
    if (!alias) throw new CtlError('no PC remote configured (git config tte.remote)', NOT_RUN_UNREACHABLE);
    client ??= queueClient(defaultRemote(alias, env), { ...env }, repo, sink);
    return client;
  };
  return {
    ready: async () => Boolean(alias) && Boolean(userToken(env)) && (await abortAfter(q().caps(), CALL_TIMEOUT_MS).catch(() => false)),
    submit: async (id, dir, priority) => abortAfter(q().submitRaw(lane, id, dir, priority, false, { kind: 'gate' }), CALL_TIMEOUT_MS),
    poll: (rawId) => withTimeout(q().waitRaw(rawId), POLL_TIMEOUT_MS),
    fetch: async (rawId, dest) => abortAfter(q().fetchRaw(rawId, dest), CALL_TIMEOUT_MS),
    cancel: async (rawId, reason) => abortAfter(q().cancelRaw(rawId, reason), CALL_TIMEOUT_MS),
    state: async (rawId) => abortAfter(q().jobState?.(rawId) ?? Promise.reject(new CtlError('job state unsupported', NOT_RUN_UNREACHABLE)), CALL_TIMEOUT_MS),
    rawState: async (rawId) => abortAfter(q().jobRawState?.(rawId) ?? Promise.resolve(undefined), CALL_TIMEOUT_MS),
    queued: async (rawId) => (await abortAfter(q().ahead(rawId), CALL_TIMEOUT_MS)) > 0,
    ahead: async (rawId) => abortAfter(q().ahead(rawId), CALL_TIMEOUT_MS),
  };
}
