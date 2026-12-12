import { describe, expect, it } from 'vitest';
import { CONNECT_BACKOFF_MS, isTransientConnect, retryConnect, type ConnectTry } from '../../tools/ci/ssh-retry';
import { runQueued, QueueUnavailable } from '../../tools/ci/e2e-route-remote';
import { CtlError, type QueueClient } from '../../tools/gpu-queue/client';
import { PcError } from '../../tools/ci/pc-remote';
import { makeDeps, okBody, P, sink } from './e2e-route-testkit';

const timeout: ConnectTry = { code: 255, stderr: 'ssh: connect to host x port 22: Operation timed out' };
const good: ConnectTry = { code: 0, stderr: '' };
const seq = (...rs: ConnectTry[]) => {
  let n = 0;
  return { run: () => Promise.resolve(rs[Math.min(n++, rs.length - 1)] as ConnectTry), calls: () => n };
};
const noWait = (log: number[] = []) => ({ sleep: (ms: number) => { log.push(ms); return Promise.resolve(); } });

describe('isTransientConnect', () => {
  it('timeouts, resets, closes, banner drops and empty stderr are transient', () => {
    for (const s of ['Operation timed out', 'Connection reset by peer', 'Connection closed by remote host', 'Connection timed out during banner exchange', 'kex_exchange_identification: x', '']) expect(isTransientConnect(s), s).toBe(true);
  });
  it('refused, denied and resolve failures are final', () => {
    for (const s of ['Connection refused', 'Permission denied (publickey)', 'Could not resolve hostname']) expect(isTransientConnect(s), s).toBe(false);
  });
});

describe('retryConnect', () => {
  it('retries a transient timeout and returns the success', async () => {
    const s = seq(timeout, good);
    const slept: number[] = [];
    expect((await retryConnect(s.run, 255, noWait(slept))).code).toBe(0);
    expect(s.calls()).toBe(2);
    expect(slept).toEqual([3000]);
  });
  it('gives up after 3 tries with a bounded total backoff', async () => {
    const s = seq(timeout);
    expect((await retryConnect(s.run, 255, noWait())).code).toBe(255);
    expect(s.calls()).toBe(3);
    expect(CONNECT_BACKOFF_MS.reduce((a, b) => a + b, 0)).toBeLessThan(15_000);
  });
  it('does not retry a refusal or a non-ssh exit', async () => {
    const s = seq({ code: 255, stderr: 'Connection refused' });
    await retryConnect(s.run, 255, noWait());
    expect(s.calls()).toBe(1);
    const t = seq({ code: 1, stderr: 'Operation timed out' });
    await retryConnect(t.run, 255, noWait());
    expect(t.calls()).toBe(1);
  });
});

describe('runQueued when the caps check cannot reach the PC', () => {
  const q: QueueClient = {
    caps: () => Promise.reject(new CtlError('PC unreachable (ssh failed)', 94)),
    submitRaw: () => Promise.reject(new Error('must not submit')),
    waitRaw: () => Promise.resolve(0),
    fetchRaw: () => Promise.resolve(),
    cancelRaw: () => Promise.resolve(),
  };
  const env = { TTE_JOBS_TOKEN: 'tok-secret-1234' };
  const deps = () => ({ ...makeDeps({ alias: 'a', distro: 'Ubuntu', ssh: 'false' }, okBody, sink(), sink()), queue: q });

  it('short lane: QueueUnavailable that does not claim the server lacks raw-e2e', async () => {
    const e = await runQueued(P('run', 'a.spec.ts'), env, '.', deps(), {}, undefined, { lane: 'short' }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(QueueUnavailable);
    expect((e as Error).message).not.toMatch(/lacks raw-e2e/);
  });
  it('full lane: PcError 94, not "too old (no raw-e2e)"', async () => {
    const e = await runQueued(P('run', 'a.spec.ts'), env, '.', deps(), {}, undefined, { lane: 'full' }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(PcError);
    expect((e as PcError).code).toBe(94);
    expect((e as Error).message).not.toMatch(/no raw-e2e/);
  });
});
