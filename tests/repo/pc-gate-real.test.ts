import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  spawn: vi.fn(),
  alias: vi.fn(),
  token: vi.fn(),
  queueClient: vi.fn(),
  planSource: vi.fn(),
  renderJob: vi.fn(),
}));

vi.mock('node:child_process', () => ({ spawnSync: h.spawn }));
vi.mock('../../tools/ci/redact', () => ({ remoteAlias: h.alias }));
vi.mock('../../tools/ci/e2e-route-remote', () => ({ defaultRemote: (a: string) => ({ alias: a }) }));
vi.mock('../../tools/ci/pc-snapshot', () => ({ planSource: h.planSource }));
vi.mock('../../tools/ci/pc-job', () => ({ renderJob: h.renderJob }));
vi.mock('../../tools/gpu-queue/client', () => {
  class CtlError extends Error {
    constructor(m: string, readonly code: number) { super(m); }
  }
  return { CtlError, queueClient: h.queueClient, userToken: h.token };
});

import { GATE_LOGS_FETCH, NOT_RUN_UNREACHABLE, POLL_TIMEOUT_MS, SUMMARY_FETCH, git, realPrepare, realQueue } from '../../tools/ci/pc-gate-real';

const fakeClient = () => ({
  caps: vi.fn(() => Promise.resolve(true)),
  submitRaw: vi.fn(() => Promise.resolve('raw-1')),
  waitRaw: vi.fn((): Promise<number | undefined> => Promise.resolve(0)),
  fetchRaw: vi.fn(() => Promise.resolve(undefined)),
  cancelRaw: vi.fn(() => Promise.resolve(undefined)),
  ahead: vi.fn(() => Promise.resolve(0)),
});

beforeEach(() => {
  for (const f of Object.values(h)) f.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('git helper', () => {
  it('returns trimmed stdout and passes cwd and args', () => {
    h.spawn.mockReturnValue({ status: 0, stdout: 'abc\n' });
    expect(git('/r', ['rev-parse', 'HEAD'])).toBe('abc');
    expect(h.spawn).toHaveBeenCalledWith('git', ['rev-parse', 'HEAD'], expect.objectContaining({ cwd: '/r' }));
  });
  it('throws naming the subcommand on non-zero exit', () => {
    h.spawn.mockReturnValue({ status: 1, stdout: '' });
    expect(() => git('/r', ['frobnicate'])).toThrow('git frobnicate failed');
  });
});

describe('realQueue', () => {
  it('exposes the unreachable code', () => {
    expect(NOT_RUN_UNREACHABLE).toBe(94);
  });

  it('ready is false without alias or token and never builds a client', async () => {
    h.alias.mockReturnValue(undefined);
    h.token.mockReturnValue('t');
    expect(await realQueue({}, '/r').ready()).toBe(false);
    h.alias.mockReturnValue('pc');
    h.token.mockReturnValue(undefined);
    expect(await realQueue({}, '/r').ready()).toBe(false);
    expect(h.queueClient).not.toHaveBeenCalled();
  });

  it('ready follows caps() when alias and token exist', async () => {
    const c = fakeClient();
    h.alias.mockReturnValue('pc');
    h.token.mockReturnValue('t');
    h.queueClient.mockReturnValue(c);
    expect(await realQueue({}, '/r').ready()).toBe(true);
    c.caps.mockResolvedValue(false);
    expect(await realQueue({}, '/r').ready()).toBe(false);
  });

  it('submit, fetch and cancel without an alias reject (never throw synchronously) with the unreachable code', async () => {
    h.alias.mockReturnValue(undefined);
    const rq = realQueue({}, '/r');
    for (const call of [() => rq.submit('id', '/d'), () => rq.fetch('id', '/d'), () => rq.cancel('id')]) {
      let p: Promise<unknown> | undefined;
      expect(() => { p = call(); }).not.toThrow();
      await expect(p).rejects.toMatchObject({ code: 94 });
    }
  });

  it('submit uses the cpu-short lane and forwards priority; client is built once', async () => {
    const c = fakeClient();
    h.alias.mockReturnValue('pc');
    h.queueClient.mockReturnValue(c);
    const q = realQueue({}, '/r');
    expect(await q.submit('id', '/d', 'high')).toBe('raw-1');
    await q.submit('id2', '/d2');
    expect(c.submitRaw).toHaveBeenNthCalledWith(1, 'cpu-short', 'id', '/d', 'high', false, { kind: 'gate' });
    expect(c.submitRaw).toHaveBeenNthCalledWith(2, 'cpu-short', 'id2', '/d2', undefined, false, { kind: 'gate' });
    expect(h.queueClient).toHaveBeenCalledTimes(1);
  });

  it('a unit-lane queue submits to cpu-unit, never cpu-short', async () => {
    const c = fakeClient();
    h.alias.mockReturnValue('pc');
    h.queueClient.mockReturnValue(c);
    await realQueue({}, '/r', 'cpu-unit').submit('id', '/d');
    expect(c.submitRaw).toHaveBeenCalledWith('cpu-unit', 'id', '/d', undefined, false, { kind: 'gate' });
  });

  it('poll returns the exit code and undefined after the timeout', async () => {
    vi.useFakeTimers();
    const c = fakeClient();
    h.alias.mockReturnValue('pc');
    h.queueClient.mockReturnValue(c);
    const q = realQueue({}, '/r');
    expect(await q.poll('raw')).toBe(0);
    c.waitRaw.mockReturnValue(new Promise<number | undefined>(() => undefined));
    const p = q.poll('raw');
    await vi.advanceTimersByTimeAsync(POLL_TIMEOUT_MS - 1);
    let done = false;
    void p.then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toBeUndefined();
  });

  it('fetch, cancel delegate; queued is true only when jobs are ahead', async () => {
    const c = fakeClient();
    h.alias.mockReturnValue('pc');
    h.queueClient.mockReturnValue(c);
    const q = realQueue({}, '/r');
    await q.fetch('raw', '/dest');
    await q.cancel('raw', 'why');
    expect(c.fetchRaw).toHaveBeenCalledWith('raw', '/dest');
    expect(c.cancelRaw).toHaveBeenCalledWith('raw', 'why');
    c.ahead.mockResolvedValue(0);
    expect(await q.queued?.('raw')).toBe(false);
    c.ahead.mockResolvedValue(2);
    expect(await q.queued?.('raw')).toBe(true);
  });
});

describe('realPrepare', () => {
  let root: string;
  beforeEach(() => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    root = mkdtempSync(join(process.cwd(), '.scratch', 'pcgr-'));
    mkdirSync(join(root, 'job'));
    h.spawn.mockReturnValue({ status: 0, stdout: '' });
    h.planSource.mockReturnValue({ sha: 'SHA1', ref: 'refs/x', sha256: 'h256', bytes: 42 });
    h.renderJob.mockReturnValue({ jobSh: 'JOB', startSh: 'START' });
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const specOf = (): { fast?: boolean; source: unknown } => (h.renderJob.mock.calls[0] as [{ fast?: boolean; source: unknown }])[0];

  const gitCalls = () => h.spawn.mock.calls.map((c) => (c[1] as string[]).join(' '));

  it('adds a detached worktree, writes job files and meta, then removes the worktree', () => {
    realPrepare(root)('deadbeef', 'job1', join(root, 'job'));
    const wt = join(root, '.scratch', 'pc-gate-wt');
    expect(gitCalls()).toContain(`worktree add --detach ${wt} deadbeef`);
    expect(gitCalls().at(-1)).toBe(`worktree remove --force ${wt}`);
    expect(readFileSync(join(root, 'job', 'job.sh'), 'utf8')).toBe('JOB');
    expect(readFileSync(join(root, 'job', 'start.sh'), 'utf8')).toBe('START');
    expect(JSON.parse(readFileSync(join(root, 'job', 'meta.json'), 'utf8'))).toEqual({ id: 'job1', lane: 'unit', sha: 'SHA1', bytes: 42, kind: 'gate' });
    const spec = specOf();
    expect(spec).toMatchObject({ id: 'job1', lane: 'unit', kind: 'gate', command: [], preflight: false, fetch: [SUMMARY_FETCH, GATE_LOGS_FETCH], source: { sha: 'SHA1', ref: 'refs/x', sha256: 'h256' } });
    expect(spec.fast).toBeUndefined();
    expect(h.planSource).toHaveBeenCalledWith(wt, 'job1', { outDir: join(root, 'job') });
  });

  it('fast mode sets fast and fastBase in the spec and fast in meta', () => {
    realPrepare(root)('deadbeef', 'job2', join(root, 'job'), true, 'basesha');
    expect(specOf()).toMatchObject({ fast: true, fastBase: 'basesha' });
    expect((JSON.parse(readFileSync(join(root, 'job', 'meta.json'), 'utf8')) as { fast?: boolean }).fast).toBe(true);
  });

  it('omits optional source fields when absent', () => {
    h.planSource.mockReturnValue({ sha: 'S', bytes: 1 });
    realPrepare(root)('x', 'job3', join(root, 'job'));
    expect(specOf().source).toEqual({ sha: 'S' });
  });

  it('removes the worktree even when planSource throws', () => {
    h.planSource.mockImplementation(() => { throw new Error('boom'); });
    expect(() => { realPrepare(root)('x', 'job4', join(root, 'job')); }).toThrow('boom');
    expect(gitCalls().at(-1)).toMatch(/^worktree remove --force /);
  });

  it('throws when worktree add fails', () => {
    h.spawn.mockImplementation((_c: string, args: string[]) => ({ status: args[1] === 'add' ? 1 : 0, stdout: '' }));
    expect(() => { realPrepare(root)('x', 'job5', join(root, 'job')); }).toThrow('git worktree failed');
  });
});
