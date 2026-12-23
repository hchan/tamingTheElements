/** Transport to the PC job server (tools/gpu-queue/ctl.py): one ssh call per request, token on stdin line 1 (never argv). */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import type { Readable } from 'node:stream';
import { redact } from '../ci/redact';
import { callerOf, cancelDirOf, recordCancel } from './cancel-attribution';
import { retryConnect } from '../ci/ssh-retry';
import { EXIT, sshArgs, type Remote } from '../ci/pc-remote';
import { FINAL, POLL_MS_QUEUED, UNKNOWN_STATE_POLLS, finalExit, nextOffset, unknownStateMessage, unknownStreak, graceMsOf, pollMsOf, submitPlan, type RawLane, type RawPriority } from './client-pure';

export { FINAL, KNOWN_STATES, UNKNOWN_STATE_POLLS, nextOffset, unknownStateMessage, unknownStreak, POLL_MS_CEIL, POLL_MS_DEFAULT, POLL_MS_FLOOR, POLL_MS_QUEUED, UNREACHABLE_GRACE_MS, effectiveLane, finalExit, graceMsOf, pollMsOf, submitPlan } from './client-pure';
export type { RawLane, RawPriority } from './client-pure';

export class UsageError extends Error {}
export const PROTO = 1;
export const CTL = 'tte-jobs/bin/ctl.py';
export const ID_RE = /^[A-Za-z0-9_-]{1,48}$/;

export type Env = Record<string, string | undefined>;
export type Reply = Record<string, unknown> & { proto?: number };
export type Ctx = { remote: Remote; owner: string; token: string; admin?: string; env: Env; cwd: string; out: NodeJS.WritableStream; err: NodeJS.WritableStream; sleep?: (ms: number) => Promise<void> };

/** Connect-retry options for one call: a transient ssh failure (timeout, reset, banner drop) is retried; refused, denied and resolve stay final. */
const connectRetry = (c: Ctx, what: string): Parameters<typeof retryConnect>[2] => ({
  ...(c.sleep ? { sleep: c.sleep } : {}),
  onRetry: (n, t) => c.err.write(`${what}: ssh connect failed; retry ${String(n)}/${String(t - 1)}\n`),
});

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

/** `stderr`: redacted ssh stderr (also written to c.err), for classification only. */
export type Raw = { code: number; stdout: Buffer; stderr?: string };
/** One remote call: stdin line 1 is the token(s) (never argv), then an optional byte stream. */
export const call = (c: Ctx, args: string[], tokenLine: string, body?: Buffer | Readable, stdoutTo?: NodeJS.WritableStream, signal?: AbortSignal): Promise<Raw> =>
  callRemote(c, ['python3', CTL, ...args], tokenLine, body, stdoutTo, signal);
/** `signal` aborts the call: the ssh child is killed and the result is EXIT.ssh. */
export function callRemote(c: Ctx, cmd: string[], tokenLine: string | undefined, body?: Buffer | Readable, stdoutTo?: NodeJS.WritableStream, signal?: AbortSignal): Promise<Raw> {
  return new Promise((resolveRun) => {
    const p = spawn(c.remote.ssh, sshArgs(c.remote, cmd), { stdio: ['pipe', 'pipe', 'pipe'], ...(signal ? { signal, killSignal: 'SIGKILL' as const } : {}) });
    const chunks: Buffer[] = [];
    let errText = '';
    if (stdoutTo) p.stdout.pipe(stdoutTo);
    else p.stdout.on('data', (d: Buffer) => chunks.push(d));
    p.stderr.on('data', (d: Buffer) => {
      const t = redact(d.toString('utf8'));
      errText = (errText + t).slice(-2000);
      c.err.write(t);
    });
    p.on('error', () => resolveRun({ code: EXIT.ssh, stdout: Buffer.alloc(0), stderr: errText }));
    p.on('close', (code) => resolveRun({ code: code ?? EXIT.ssh, stdout: Buffer.concat(chunks), stderr: errText }));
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
  let r: Reply;
  try {
    r = JSON.parse(line) as Reply;
  } catch {
    throw new CtlError('malformed reply from the PC', EXIT.unreachable);
  }
  if (r.proto !== PROTO) throw new CtlError(`server speaks protocol ${String(r.proto)}, client ${String(PROTO)}: run pnpm gpu:setup`, 97);
  return r;
}

export async function ask(c: Ctx, args: string[], opts: { admin?: boolean; body?: Buffer; signal?: AbortSignal; noRetry?: boolean } = {}): Promise<Reply> {
  // A Buffer body can be resent; a stream body is consumed by the first try, so only the former retries.
  // `noRetry`: the wait loop counts its own failures over the unreachable window, so a per-call retry must not stretch it.
  const retriable = !opts.noRetry && (!opts.body || Buffer.isBuffer(opts.body));
  const raw = retriable
    ? await retryConnect(async () => {
        const r = await call(c, args, tokenLine(c, opts.admin), opts.body, undefined, opts.signal);
        return opts.signal?.aborted ? { ...r, stderr: 'aborted' } : r; // an abort kills ssh: never retry it
      }, EXIT.ssh, connectRetry(c, 'poll'))
    : await call(c, args, tokenLine(c, opts.admin), opts.body, undefined, opts.signal);
  if (raw.code === EXIT.ssh) throw new CtlError('PC unreachable (ssh failed)', EXIT.unreachable);
  if (raw.code !== 0) throw new CtlError(`ctl exited ${String(raw.code)}`, raw.code);
  return parseReply(raw);
}


/** What a raw job is, for the server's RAM accounting and dedupe (`--kind`). */
export type RawKind = 'e2e-short' | 'e2e-full' | 'flake' | 'gate' | 'art';
/** `detach`: the caller will not wait on the job (no poller, `--detach`); `kind` is sent as `--kind`. */
export type RawSubmitOpts = { detach?: boolean; kind?: RawKind };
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
  /** Records one attribution line (caller, reason, job id, time) before cancelling; `reason` says why the caller cancels. */
  cancelRaw(rawId: string, reason?: string): Promise<void>;
};
export type AheadClient = QueueClient & {
  /** Jobs queued before ours in its lane (0 = ours is next, running or finished), from the live `list` place. */
  ahead(rawId: string): Promise<number>;
  /** The server's own state for the job (`list` row): queued, running, final (done, failed, cancelled, lost) or missing (no row). */
  jobState?(rawId: string): Promise<'queued' | 'running' | 'final' | 'missing'>;
  /** The server's exact state string for the job (`list` row), undefined when there is no row. */
  jobRawState?(rawId: string): Promise<string | undefined>;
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
  const c: Ctx = { remote, owner: ownerId(env, cwd), token: userToken(env) ?? '', env, cwd, out: quiet, err: quiet, sleep: (ms) => clock.sleep(ms) };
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
      let unknown = 0;
      while (sub.live > 0) {
        let r: Reply;
        try {
          r = await ask(c, ['log', rawName(rawId), '--offset', String(offset), ...((await capList()).includes('raw-dedupe') ? ['--owner', c.owner] : [])], { noRetry: true });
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
        offset = nextOffset(r['offset'], offset);
        const state = String(r['state']);
        lastState = state;
        if (FINAL.has(state)) return finalExit(state, r['rc']);
        unknown = unknownStreak(state, unknown);
        if (unknown >= UNKNOWN_STATE_POLLS) throw new CtlError(unknownStateMessage(rawId, state), EXIT.lost);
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
      // Retry a transient ssh connect failure; one that survives is "unreachable" (thrown), never "lacks raw-e2e".
      const raw = await retryConnect(() => call(c, ['version'], tokenLine(c)), EXIT.ssh, {
        onRetry: (n, t) => c.err.write(`caps check: ssh connect failed; retry ${String(n)}/${String(t - 1)}\n`),
      });
      if (raw.code === EXIT.ssh) throw new CtlError('PC unreachable (ssh failed)', EXIT.unreachable);
      try {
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
        // Each try re-packs the dir (uploadTar spawns a fresh tar), so a retry resends the whole upload.
        const cmd = ['python3', CTL, 'submit-raw', '--owner', c.owner, '--lane', useLane, ...more, ...(force ? ['--force'] : []), ...(opts.detach ? ['--detach'] : []), ...(opts.kind ? ['--kind', opts.kind] : []), rawName(id)];
        let tries = 0;
        const { raw, tcode } = await retryConnect(async () => {
          tries++;
          const r = await uploadTar(c, dir, cmd, tokenLine(c));
          return { ...r, code: r.raw.code, ...(r.raw.stderr === undefined ? {} : { stderr: r.raw.stderr }) };
        }, EXIT.ssh, connectRetry(c, 'submit'));
        if (raw.code === EXIT.ssh) throw new CtlError('PC unreachable (ssh failed)', EXIT.unreachable);
        // A retry only happens after a lost link: if the first upload had reached the server, the retry meets its own job ("already exists", exit 2). The id is the same, so the job is queued: success.
        if (tries > 1 && raw.code === 2 && /already exists/i.test(raw.stderr ?? '')) {
          c.err.write(`submit: retry found job ${id} already on the PC (first upload landed); continuing\n`);
          return id;
        }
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
        // `list` does not refresh the follower timestamp the server's reaper checks (ctl.py reap_queued, 15 min); `log` does. The router's
        // waitTurn (up to 1200 s) only calls ahead, so poll `log` at the end of the file (no data) to stay a live follower. Best effort.
        if (row?.['state'] === 'queued' && (await capList()).includes('raw-dedupe')) {
          await ask(c, ['log', rawName(rawId), '--offset', String(2 ** 40), '--owner', c.owner], { noRetry: true }).catch(() => undefined);
        }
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
    jobRawState: (rawId) =>
      guarded(async () => {
        // `--all`: the owner comes from the caller's checkout, so a tick in the main checkout never sees jobs a builder worktree submitted under its own owner (printed "unknown"). Read-only; job ids are unique.
        const r = await ask(c, ['list', '--all']);
        const rows = Array.isArray(r['jobs']) ? (r['jobs'] as Record<string, unknown>[]) : [];
        const st = rows.find((j) => j['id'] === rawName(rawId))?.['state'];
        return typeof st === 'string' ? st : undefined;
      }),
    laneStatus: (signal) =>
      guarded(async () => {
        const r = await ask(c, ['status'], signal ? { signal } : {});
        const l = r['lanes'];
        return l && typeof l === 'object' ? (l as Record<string, { running?: { owner?: unknown }[]; queued?: unknown[] }>) : {};
      }),
    cancelRaw: (rawId, reason) =>
      guarded(async () => {
        const dir = cancelDirOf(cwd);
        if (dir) recordCancel(dir, { at: new Date().toISOString(), caller: callerOf(env, process.argv[1], c.owner, process.pid), reason: reason ?? 'unspecified', rawId });
        await ask(c, ['cancel', '--owner', c.owner, rawName(rawId)]);
      }),
  };
}
