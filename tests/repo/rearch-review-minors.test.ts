import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { acquireLease } from '../../tools/ci/lease';
import { MAX_RUN_MS } from '../../tools/ci/nightly-fix-logic';
import { reasonLines } from '../../tools/ci/nightly-push-dry';
import { pushThroughPusher, type PushDeps, type PushStatus } from '../../tools/ci/nightly-push';
import { PUSH_LEASE, PUSH_LEASE_HEARTBEAT_MS, PUSH_LEASE_TTL_MS, pushLeaseDirFor, pushToMain, pushToMainSync, steppedClock, type PusherDeps } from '../../tools/ci/pusher';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const ok = { code: 0, stdout: '', stderr: '' };
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'rearch-minors-'));
};

describe('rearch integration review minors', () => {
  it('redacts addresses from a failed git push reason', async () => {
    const d: PusherDeps = {
      env: {}, repo: '.', leaseDir: scratch(), now: () => 1, sleep: () => Promise.resolve(), hardStopMs: 1, pidAlive: () => true,
      run: (_c, args) => {
        if (args[0] === 'merge-base') return args[3] === 'origin/main' ? { ...ok, code: 1 } : ok;
        if (args[0] === 'push') return { code: 1, stdout: '', stderr: 'fatal: unable to access user@10.1.2.3:repo.git' };
        return ok;
      },
    };
    const o = await pushToMain(d, SHA, 'x');
    expect(o.kind).toBe('push-failed');
    expect(o.reason).not.toContain('10.1.2.3');
  });
  it('the lease dir falls back to <git dir>/tte-locks, never a relative path', () => {
    expect(pushLeaseDirFor('/c/.git\n', '/r/.git')).toBe(join('/c/.git', 'tte-locks'));
    expect(pushLeaseDirFor('', '/r/.git')).toBe(join('/r/.git', 'tte-locks'));
  });
  it('dry-run reasonLines gives a reason when there are no blockers (already-on-origin)', () => {
    const s = { schema: 1, verdict: 'pass', sha: SHA, pushed: false, blockers: [], reason: 'already on origin' } as unknown as PushStatus;
    expect(reasonLines(s, [])).toContain('  reason: already on origin');
  });
});

describe('rearch integration review minors, second slice', () => {
  it('pushMerged records already-on-origin as pushed (same as pushCleanNight), without a Pages dispatch', () => {
    const src = readFileSync(join(process.cwd(), 'tools/ci/nightly-fix-land.ts'), 'utf8');
    expect(src).toMatch(/already-on-origin'\) return done\(true, true, \[\]\)/);
    expect(src).not.toMatch(/return done\(false, true, \[\]\)/);
  });
  it('a stepped clock advances through sleepSync, so the lease wait ends instead of spinning on a frozen now', () => {
    const clock = steppedClock(new Date('2026-11-30T02:00:00Z'));
    const t0 = clock.now().getTime();
    expect(clock.now().getTime()).toBe(t0);
    clock.sleepSync(5000);
    expect(clock.now().getTime()).toBe(t0 + 5000);
    const dir = scratch();
    const dep = { env: {}, repo: '.', leaseDir: dir, now: () => clock.now().getTime(), sleepSync: clock.sleepSync, hardStopMs: t0 + 60_000, pidAlive: () => true, sleep: () => Promise.resolve(), run: () => ok };
    acquireLease(dir, PUSH_LEASE, { ttlHard: PUSH_LEASE_TTL_MS, heartbeatMs: PUSH_LEASE_HEARTBEAT_MS, now: dep.now, pid: 1, pidAlive: () => true });
    const o = pushToMainSync(dep, SHA, 'x');
    expect(o.kind).toBe('lease-held');
    expect(clock.now().getTime()).toBeGreaterThanOrEqual(t0 + 60_000);
  });
  it('nightly-push-dry and nightly-sim run on a stepped clock, not a frozen one', () => {
    for (const f of ['tools/ci/nightly-push-dry.ts', 'tools/ci/nightly-sim.ts']) expect(readFileSync(join(process.cwd(), f), 'utf8')).toContain('steppedClock(');
  });
  it('pushThroughPusher refuses past the hard stop before touching the lease or the network', () => {
    const calls: string[] = [];
    const start = Date.parse('2026-11-30T02:00:00Z');
    const d: PushDeps = { env: {}, repo: '.', statusDir: scratch(), now: () => new Date(start + MAX_RUN_MS + 1), out: () => undefined, run: (c, a) => { calls.push(`${c} ${a.join(' ')}`); return ok; } };
    const o = pushThroughPusher(d, SHA, start, 'x');
    expect(o).toMatchObject({ kind: 'blocked', lease: 'none' });
    expect(o.reason).toMatch(/hard stop/);
    expect(calls).toEqual([]);
  });
});
