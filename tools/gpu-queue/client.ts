/** Transport to the PC job server (tools/gpu-queue/ctl.py): one ssh call per request, token on stdin line 1 (never argv). */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import type { Readable } from 'node:stream';
import { redact } from '../ci/redact';
import { EXIT, sshArgs, type Remote } from '../ci/pc-remote';

/** Smallest accepted TTE_JOBS_POLL_MS; anything lower would busy-loop against the PC. */
export const POLL_MS_FLOOR = 100;
export const POLL_MS_DEFAULT = 2000;
/** Poll interval while a job is still queued (nothing to stream yet), unless TTE_JOBS_POLL_MS is set. */
export const POLL_MS_QUEUED = 10_000;
export const pollMsOf = (env: Record<string, string | undefined>): number => {
  const raw = env['TTE_JOBS_POLL_MS'];
  if (raw === undefined || !/^\d+$/.test(raw)) return POLL_MS_DEFAULT;
  const v = Number(raw);
  return v >= POLL_MS_FLOOR ? v : POLL_MS_DEFAULT;
};

/** How long a poll loop tolerates an unreachable PC before giving up (time-based; env TTE_JOBS_UNREACHABLE_MS overrides). */
export const UNREACHABLE_GRACE_MS = 120_000;
export const graceMsOf = (env: Record<string, string | undefined>): number => {
  const raw = env['TTE_JOBS_UNREACHABLE_MS'];
  return raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : UNREACHABLE_GRACE_MS;
};

export class UsageError extends Error {}
export const PROTO = 1;
export const CTL = 'tte-jobs/bin/ctl.py';
export const ID_RE = /^[A-Za-z0-9_-]{1,48}$/;
export const FINAL = new Set(['done', 'failed', 'cancelled', 'lost']);

/** Exit code for a finished raw job. A failed job with no numeric rc died without reporting (infra fault): 93 (lost), never 1 (red). */
export function finalExit(state: string, rc: unknown): number {
  if (state === 'lost') return EXIT.lost;
  if (state === 'cancelled') return 130;
  if (typeof rc === 'number') return rc;
  return state === 'done' ? 0 : EXIT.lost;
}

export type Env = Record<string, string | undefined>;
export type Reply = Record<string, unknown> & { proto?: number };
export type Ctx = { remote: Remote; owner: string; token: string; admin?: string; env: Env; cwd: string; out: NodeJS.WritableStream; err: NodeJS.WritableStream };

export function ownerId(env: Env, cwd: string): string {
  const e = env['TTE_JOBS_OWNER']?.trim();
  if (e) {
    if (!ID_RE.test(e)) throw new UsageError('TTE_JOBS_OWNER must match [A-Za-z0-9_-]{1,48}');
    return e;
  }
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' });
  const top = r.status === 0 ? r.stdout.trim() : resolve(cwd);
  const name = basename(top).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 39) || 'w';
  return `${name}-${createHash('sha256').update(top).digest('hex').slice(0, 8)}`;
}

export const configDir = (env: Env): string => env['TTE_JOBS_CONFIG_DIR'] || join(homedir(), '.config', 'tte-jobs');
export function userToken(env: Env): string | undefined {
  const t = env['TTE_JOBS_TOKEN']?.trim();
  if (t) return t;
  try {
    return readFileSync(join(configDir(env), 'token'), 'utf8').trim() || undefined;
  } catch {
    return undefined;
  }
}

export type Raw = { code: number; stdout: Buffer };
/** One remote call: stdin line 1 is the token(s) (never argv), then an optional byte stream. */
export const call = (c: Ctx, args: string[], tokenLine: string, body?: Buffer | Readable, stdoutTo?: NodeJS.WritableStream, signal?: AbortSignal): Promise<Raw> =>
  callRemote(c, ['python3', CTL, ...args], tokenLine, body, stdoutTo, signal);
/** `signal` aborts the call: the ssh child is killed and the result is EXIT.ssh. */
export function callRemote(c: Ctx, cmd: string[], tokenLine: string | undefined, body?: Buffer | Readable, stdoutTo?: NodeJS.WritableStream, signal?: AbortSignal): Promise<Raw> {
  return new Promise((resolveRun) => {
    const p = spawn(c.remote.ssh, sshArgs(c.remote, cmd), { stdio: ['pipe', 'pipe', 'pipe'], ...(signal ? { signal, killSignal: 'SIGKILL' as const } : {}) });
    const chunks: Buffer[] = [];
    if (stdoutTo) p.stdout.pipe(stdoutTo);
    else p.stdout.on('data', (d: Buffer) => chunks.push(d));
    p.stderr.on('data', (d: Buffer) => c.err.write(redact(d.toString('utf8'))));
    p.on('error', () => resolveRun({ code: EXIT.ssh, stdout: Buffer.alloc(0) }));
    p.on('close', (code) => resolveRun({ code: code ?? EXIT.ssh, stdout: Buffer.concat(chunks) }));
    p.stdin.on('error', () => undefined);
    if (tokenLine !== undefined) p.stdin.write(`${tokenLine}\n`);
    if (body && !Buffer.isBuffer(body)) body.pipe(p.stdin);
    else p.stdin.end(body);
  });
}

/** Hard bound on one tar-over-ssh upload (owner 2026-12-01: a drain-less remote hung a tick for 4 h 38 min). */
export const UPLOAD_TIMEOUT_MS = 5 * 60_000;
/** Streams `tar dir` into the remote command; past `timeoutMs` the ssh and tar children are killed and the result is EXIT.ssh (never hangs). */
export async function uploadTar(c: Ctx, dir: string, cmd: string[], token: string, timeoutMs: number = UPLOAD_TIMEOUT_MS): Promise<{ raw: Raw; tcode: number }> {
  const tar = spawn('tar', ['-cf', '-', '-C', dir, '.'], { stdio: ['ignore', 'pipe', 'inherit'] });
  // 'exit', not 'close': after the ssh child dies tar.stdout is unpiped and left paused with buffered data, so it never ends and tar's 'close' never fires (the 240 s PC hang).
  const tarDone = new Promise<number>((res) => {
    tar.on('error', () => res(1));
    tar.on('exit', (code) => res(code ?? 1));
  });
  const signal = AbortSignal.timeout(timeoutMs);
  signal.addEventListener('abort', () => { tar.kill('SIGKILL'); tar.stdout.destroy(); }, { once: true });
  const raw = await callRemote(c, cmd, token, tar.stdout, undefined, signal);
  return { raw, tcode: await tarDone };
}

export const tokenLine = (c: Ctx, admin = false): string => (admin && c.admin ? `${c.token} ${c.admin}` : c.token);

export class CtlError extends Error {
  constructor(message: string, readonly code: number) {
    super(message);
  }
}

export function parseReply(raw: Raw): Reply {
  const line = raw.stdout.toString('utf8').split('\n').filter((l) => l.startsWith('{')).pop();
  if (!line) throw new CtlError('empty reply from the PC', EXIT.unreachable);
  const r = JSON.parse(line) as Reply;
  if (r.proto !== PROTO) throw new CtlError(`server speaks protocol ${String(r.proto)}, client ${String(PROTO)}: run pnpm gpu:setup`, 97);
  return r;
}

export async function ask(c: Ctx, args: string[], opts: { admin?: boolean; body?: Buffer; signal?: AbortSignal } = {}): Promise<Reply> {
  const raw = await call(c, args, tokenLine(c, opts.admin), opts.body, undefined, opts.signal);
  if (raw.code === EXIT.ssh) throw new CtlError('PC unreachable (ssh failed)', EXIT.unreachable);
  if (raw.code !== 0) throw new CtlError(`ctl exited ${String(raw.code)}`, raw.code);
  return parseReply(raw);
}


export type RawLane = 'cpu-short' | 'cpu-full' | 'cpu-unit';
/** `cpu-unit` (builder unit gate, own lane so it does not wait behind e2e or pc-gate) needs the server cap `raw-lane-unit`; an older server gets `cpu-short`. */
export function effectiveLane(lane: RawLane, caps: unknown): RawLane {
  return lane === 'cpu-unit' && !(Array.isArray(caps) && caps.includes('raw-lane-unit')) ? 'cpu-short' : lane;
}
export type RawPriority = 'normal' | 'high' | 'top';
/** What a raw job is, for the server's RAM accounting and dedupe (`--kind`). */
export type RawKind = 'e2e-short' | 'e2e-full' | 'flake' | 'gate' | 'art';
/** `detach`: the caller will not wait on the job (no poller, `--detach`); `kind` is sent as `--kind`. */
export type RawSubmitOpts = { detach?: boolean; kind?: RawKind };
/**
 * Where and how a raw job is queued for the server's caps. `top` (pc-gate, owner 2026-12-01) is queued ahead of every waiting job whatever
 * its age (cap `raw-priority-top`); an older server only knows `high` (ahead of young normal jobs); a server with neither would leave it
 * FIFO behind builder jobs, so it goes to `cpu-full`, which builders never use. Pure.
 */
export function submitPlan(lane: RawLane, priority: RawPriority, caps: unknown): { lane: RawLane; flags: string[] } {
  const has = (c: string): boolean => Array.isArray(caps) && caps.includes(c);
  if (priority === 'top') {
    if (has('raw-priority-top')) return { lane: effectiveLane(lane, caps), flags: ['--priority', 'top'] };
    if (has('raw-priority')) return { lane: effectiveLane(lane, caps), flags: ['--priority', 'high'] };
    return { lane: 'cpu-full', flags: [] };
  }
  return { lane: effectiveLane(lane, caps), flags: priority === 'high' && has('raw-priority') ? ['--priority', 'high'] : [] };
}
export type QueueClient = {
  caps(): Promise<boolean>;
  /** Optional: whether the server advertises this cap (one cached `version` call). */
  hasCap?(cap: string): Promise<boolean>;
  /** `high` (retry of a red) is queued ahead of routine jobs when the server has the raw-priority cap, else plain FIFO. */
  /** `force` passes `--force` to submit-raw (no dedupe or reuse: a fresh run). */
  submitRaw(lane: RawLane, id: string, dir: string, priority?: RawPriority, force?: boolean, opts?: RawSubmitOpts): Promise<string>;
  /** Single-flight per job id: a repeat call joins the one poll loop; it stops once every caller's `signal` has aborted (that caller rejects). */
  waitRaw(rawId: string, signal?: AbortSignal): Promise<number>;
  fetchRaw(rawId: string, dest: string): Promise<void>;
  cancelRaw(rawId: string): Promise<void>;
};
export type AheadClient = QueueClient & {
  /** Jobs queued before ours in its lane (0 = ours is next, running or finished), from the live `list` place. */
  ahead(rawId: string): Promise<number>;
  /** The server's own state for the job (`list` row): queued, running, final (done, failed, cancelled, lost) or missing (no row). */
  jobState?(rawId: string): Promise<'queued' | 'running' | 'final' | 'missing'>;
  /** Per-lane running and queued jobs from the server's `status` (all owners). */
  laneStatus(signal?: AbortSignal): Promise<Record<string, { running?: { owner?: unknown }[]; queued?: unknown[] } | undefined>>;
};

/** Injectable time source for the poll loop (tests drive a virtual clock; production uses Date.now and setTimeout). */
export type Clock = { now(): number; sleep(ms: number): Promise<void> };
const realClock: Clock = { now: () => Date.now(), sleep: (ms) => new Promise((res) => setTimeout(res, ms)) };

/** Raw (cpu-lane) jobs: submit a job dir, follow it to its own exit code, fetch out/, cancel. Everything printed goes through redact(). */
export function queueClient(remote: Remote, env: Env, cwd: string, err: NodeJS.WritableStream, clock: Clock = realClock): AheadClient {
  const scrub = (s: string): string => redact(s.split(remote.alias).join('<pc>'));
  const quiet = { write: (s: string | Uint8Array): boolean => err.write(scrub(String(s))) } as NodeJS.WritableStream;
  const c: Ctx = { remote, owner: ownerId(env, cwd), token: userToken(env) ?? '', env, cwd, out: quiet, err: quiet };
  const guarded = async <T>(f: () => Promise<T>): Promise<T> => {
    try {
      return await f();
    } catch (e) {
      if (e instanceof CtlError) throw new CtlError(scrub(e.message), e.code);
      throw e;
    }
  };
  const rawName = (id: string): string => {
    if (!ID_RE.test(id)) throw new UsageError(`bad job id ${id}`);
    return id;
  };
  const sleep = (ms: number): Promise<void> => clock.sleep(ms);
  const pollLoop = (rawId: string, sub: { live: number }): Promise<number> =>
    guarded(async () => {
      const poll = pollMsOf(env);
      const queuedPoll = env['TTE_JOBS_POLL_MS'] === undefined ? POLL_MS_QUEUED : poll;
      let offset = 0;
      const grace = graceMsOf(env);
      let downSince = 0;
      let lastState = 'queued';
      while (sub.live > 0) {
        let r: Reply;
        try {
          r = await ask(c, ['log', rawName(rawId), '--offset', String(offset), ...((await capList()).includes('raw-dedupe') ? ['--owner', c.owner] : [])]);
          downSince = 0;
        } catch (e) {
          if (!(e instanceof CtlError) || e.code !== EXIT.unreachable) throw e;
          downSince ||= clock.now();
          if (clock.now() - downSince >= grace) {
            if (lastState === 'queued') c.err.write(`job ${rawId} may still be queued on the PC: attach later with pnpm gpu:wait ${rawId}, or cancel with pnpm gpu:cancel ${rawId}\n`);
            throw e;
          }
          await sleep(poll);
          continue;
        }
        const text = String(r['text'] ?? '');
        if (text) c.out.write(text);
        offset = Number(r['offset'] ?? offset);
        const state = String(r['state']);
        lastState = state;
        if (FINAL.has(state)) return finalExit(state, r['rc']);
        await sleep(state === 'queued' ? queuedPoll : poll);
      }
      throw new CtlError('wait aborted', 130);
    });
  // Only a successful `version` is cached: a failed call (ssh drop) must not hide the caps for the rest of the run.
  let capCache: Promise<string[]> | undefined;
  const capList = (): Promise<string[]> => {
    if (capCache) return capCache;
    const p = call(c, ['version'], tokenLine(c)).then(
      (raw) => {
        if (raw.code !== 0) throw new Error('version failed');
        const v = parseReply(raw)['caps'];
        return Array.isArray(v) ? v.map(String) : [];
      },
    );
    capCache = p;
    const forget = (): void => {
      if (capCache === p) capCache = undefined;
    };
    p.catch(forget);
    return p.catch(() => [] as string[]);
  };
  const waits = new Map<string, { live: number; p: Promise<number> }>();
  const joinWait = (rawId: string, signal?: AbortSignal): Promise<number> => {
    let sub = waits.get(rawId);
    if (!sub) {
      const created = { live: 1, p: Promise.resolve(0) }; // the creating caller
      sub = created;
      created.p = pollLoop(rawId, created).finally(() => {
        if (waits.get(rawId) === created) waits.delete(rawId);
      });
      waits.set(rawId, created);
    } else sub.live++;
    const mine = sub;
    if (!signal) return mine.p;
    return new Promise<number>((res, rej) => {
      const onAbort = (): void => {
        mine.live--;
        rej(new CtlError('wait aborted', 130));
      };
      if (signal.aborted) {
        mine.p.catch(() => undefined); // the poll loop may still reject ('wait aborted'); nobody else handles it
        return onAbort();
      }
      signal.addEventListener('abort', onAbort, { once: true });
      mine.p.then(res, rej).finally(() => signal.removeEventListener('abort', onAbort));
    });
  };
  return {
    hasCap: async (cap) => (await capList()).includes(cap),
    async caps() {
      try {
        const raw = await call(c, ['version'], tokenLine(c));
        if (raw.code !== 0) return false;
        const caps = parseReply(raw)['caps'];
        return Array.isArray(caps) && caps.includes('raw-e2e');
      } catch {
        return false;
      }
    },
    submitRaw: (lane, id, dir, priority = 'normal', force = false, opts = {}) =>
      guarded(async () => {
        let more: string[] = [];
        let useLane = lane;
        if (priority !== 'normal' || lane === 'cpu-unit') {
          const v = await call(c, ['version'], tokenLine(c));
          const plan = submitPlan(lane, priority, v.code === 0 ? parseReply(v)['caps'] : []);
          more = plan.flags;
          useLane = plan.lane;
        }
        const { raw, tcode } = await uploadTar(c, dir, ['python3', CTL, 'submit-raw', '--owner', c.owner, '--lane', useLane, ...more, ...(force ? ['--force'] : []), ...(opts.detach ? ['--detach'] : []), ...(opts.kind ? ['--kind', opts.kind] : []), rawName(id)], tokenLine(c));
        if (raw.code === EXIT.ssh) throw new CtlError('PC unreachable (ssh failed)', EXIT.unreachable);
        if (raw.code !== 0) throw new CtlError(`submit-raw exited ${String(raw.code)}`, raw.code);
        if (tcode !== 0) throw new CtlError('could not pack the job dir', 1);
        return String(parseReply(raw)['id']);
      }),
    waitRaw: (rawId, signal) => joinWait(rawId, signal),
    fetchRaw: (rawId, dest) =>
      guarded(async () => {
        mkdirSync(dest, { recursive: true });
        const tar = spawn('tar', ['-xf', '-', '-C', dest], { stdio: ['pipe', 'inherit', 'inherit'] });
        const done = new Promise<number>((res) => tar.on('close', (code) => res(code ?? 1)));
        const raw = await call(c, ['fetch', rawName(rawId)], tokenLine(c), undefined, tar.stdin);
        const tcode = await done;
        if (raw.code === EXIT.ssh) throw new CtlError('PC unreachable (ssh failed)', EXIT.unreachable);
        if (raw.code !== 0) throw new CtlError(`ctl exited ${String(raw.code)}`, raw.code);
        if (tcode !== 0) throw new CtlError('could not unpack the results', 1);
      }),
    ahead: (rawId) =>
      guarded(async () => {
        const r = await ask(c, ['list', '--owner', c.owner]);
        const rows = Array.isArray(r['jobs']) ? (r['jobs'] as Record<string, unknown>[]) : [];
        const row = rows.find((j) => j['id'] === rawName(rawId));
        const place = row?.['state'] === 'queued' ? Number(row['place']) : 0;
        return Number.isFinite(place) && place > 1 ? place - 1 : 0;
      }),
    jobState: (rawId) =>
      guarded(async () => {
        const r = await ask(c, ['list', '--owner', c.owner]);
        const rows = Array.isArray(r['jobs']) ? (r['jobs'] as Record<string, unknown>[]) : [];
        const st = rows.find((j) => j['id'] === rawName(rawId))?.['state'];
        if (st === undefined) return 'missing';
        return st === 'queued' || st === 'running' ? st : 'final';
      }),
    laneStatus: (signal) =>
      guarded(async () => {
        const r = await ask(c, ['status'], signal ? { signal } : {});
        const l = r['lanes'];
        return l && typeof l === 'object' ? (l as Record<string, { running?: { owner?: unknown }[]; queued?: unknown[] }>) : {};
      }),
    cancelRaw: (rawId) =>
      guarded(async () => {
        await ask(c, ['cancel', '--owner', c.owner, rawName(rawId)]);
      }),
  };
}
