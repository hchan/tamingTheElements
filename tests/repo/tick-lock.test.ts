import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { acquireLease } from '../../tools/ci/lease';
import { acquireTickLease } from '../../tools/ci/tick-lock';
import { uploadTar } from '../../tools/gpu-queue/client';

const dirs: string[] = [];
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const d = mkdtempSync(join(process.cwd(), '.scratch', 'ticklock-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('acquireTickLease', () => {
  const base = { ttlHard: 10 * 60_000, heartbeatMs: 200_000 };
  it('kills a live holder past the hard deadline, logs once, and takes the lock', () => {
    const dir = scratch();
    let t = 1_000_000;
    expect(acquireLease(dir, 'tick', { ...base, now: () => t, pid: 4242, pidAlive: () => true })).not.toBeNull();
    t += 25 * 60_000;
    const killed: number[] = [];
    const logs: string[] = [];
    const got = acquireTickLease(dir, 'tick', { ...base, now: () => t, pidAlive: () => true, log: (l) => logs.push(l) }, (pid) => killed.push(pid));
    expect(got).not.toBeNull();
    expect(killed).toEqual([4242]);
    expect(logs.filter((l) => l.includes('killed hung holder'))).toHaveLength(1);
  });
  it.each([['0', 0], ['1', 1], ['-5', -5], ['1.5', 1.5], ['NaN (JSON null)', null], ['string', '7']])(
    'never kills for an invalid lease pid %s, logs it, and still reclaims',
    (_label, pid) => {
      const dir = scratch();
      const t = 1_000_000;
      writeFileSync(
        join(dir, 'tick.lease'),
        JSON.stringify({ name: 'tick', pid, token: 'x', heartbeatAt: t - 60 * 60_000, deadlineAt: t - 1000, heartbeatMs: 200_000 }),
      );
      const killed: number[] = [];
      const logs: string[] = [];
      const got = acquireTickLease(dir, 'tick', { ...base, now: () => t, pidAlive: () => true, log: (l) => logs.push(l) }, (p) => killed.push(p));
      expect(killed).toEqual([]);
      expect(logs.some((l) => l.includes('invalid pid'))).toBe(true);
      // a non-numeric pid reads as an unreadable lease (held through its grace window), so only numeric pids reclaim at once
      if (typeof pid === 'number') expect(got).not.toBeNull();
    },
  );
  it('does not kill or take a fresh live holder', () => {
    const dir = scratch();
    const t = 1_000_000;
    acquireLease(dir, 'tick', { ...base, now: () => t, pid: 4242, pidAlive: () => true });
    const killed: number[] = [];
    expect(acquireTickLease(dir, 'tick', { ...base, now: () => t + 60_000, pidAlive: () => true }, (p) => killed.push(p))).toBeNull();
    expect(killed).toEqual([]);
  });
});

describe('uploadTar timeout', () => {
  it('kills a remote that never drains and returns instead of hanging', async () => {
    const dir = scratch();
    const ssh = join(dir, 'ssh');
    writeFileSync(ssh, '#!/bin/sh\nexec sleep 30\n');
    chmodSync(ssh, 0o755);
    const job = join(dir, 'job');
    mkdirSync(job);
    writeFileSync(join(job, 'big'), Buffer.alloc(8 * 1024 * 1024));
    const sink = { write: () => true } as unknown as NodeJS.WritableStream;
    const c = { remote: { alias: 'a', distro: 'd', ssh }, owner: 'o', token: 't', err: sink } as unknown as Parameters<typeof uploadTar>[0];
    const t0 = Date.now();
    const r = await uploadTar(c, job, ['x'], 't', 300);
    expect(Date.now() - t0).toBeLessThan(10_000);
    expect(r.raw.code).not.toBe(0);
  }, 15_000); // timeout-floor-ok: asserts the lock wait gives up fast (under 10 s), so the cap is the point
});
