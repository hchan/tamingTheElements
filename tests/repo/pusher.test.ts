import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { acquireLease } from '../../tools/ci/lease';
import { PUSH_LEASE, pushToMain, pushToMainSync, type PusherDeps } from '../../tools/ci/pusher';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  return mkdtempSync(join(process.cwd(), '.scratch', 'pusher-'));
};
type Run = PusherDeps['run'];
const ok = { code: 0, stdout: '', stderr: '' };
/** Fake runner: records git calls; sha is not in origin, origin is an ancestor of sha; `push` decides the push result. */
const fake = (push: () => { code: number; stdout: string; stderr: string } = () => ok, onPush?: () => void): { run: Run; calls: string[][] } => {
  const calls: string[][] = [];
  const run: Run = (_c, args) => {
    calls.push([...args]);
    if (args[0] === 'merge-base') return args[3] === 'origin/main' ? { ...ok, code: 1 } : ok;
    if (args[0] === 'push') { onPush?.(); return push(); }
    return ok;
  };
  return { run, calls };
};
const deps = (leaseDir: string, run: Run, o: Partial<PusherDeps> = {}): PusherDeps => ({
  env: {}, repo: '.', leaseDir, run, now: () => 1_000_000, sleep: () => Promise.resolve(), hardStopMs: 1_000_000, pidAlive: () => true, ...o,
});
const pushes = (c: string[][]): number => c.filter((a) => a[0] === 'push').length;

describe('pushToMain', () => {
  it('two calls while a lease is live: one push, one lease-held', async () => {
    const dir = scratch();
    const f2 = fake();
    let second: ReturnType<typeof pushToMain> | undefined;
    const f = fake(undefined, () => { second = pushToMain(deps(dir, f2.run), SHA, 'second'); });
    const first = await pushToMain(deps(dir, f.run), SHA, 'first');
    expect(first.kind).toBe('pushed');
    expect((await second)?.kind).toBe('lease-held');
    expect(pushes(f.calls) + pushes(f2.calls)).toBe(1);
  });

  it('waits for a live holder up to the hard stop, then lease-held', async () => {
    const dir = scratch();
    let t = 0;
    expect(acquireLease(dir, PUSH_LEASE, { ttlHard: 1e12, heartbeatMs: 1e12, now: () => t, pidAlive: () => true })).not.toBeNull();
    const f = fake();
    const r = await pushToMain(deps(dir, f.run, { now: () => t, sleep: (ms) => { t += ms; return Promise.resolve(); }, hardStopMs: 20_000 }), SHA, 'wait');
    expect(r.kind).toBe('lease-held');
    expect(t).toBeGreaterThanOrEqual(20_000);
    expect(t).toBeLessThan(40_000);
    expect(pushes(f.calls)).toBe(0);
  });

  it('reclaims a dead-pid lease and pushes', async () => {
    const dir = scratch();
    expect(acquireLease(dir, PUSH_LEASE, { ttlHard: 600_000, heartbeatMs: 200_000, now: () => 1_000_000, pid: 999_999 })).not.toBeNull();
    const f = fake();
    const r = await pushToMain(deps(dir, f.run, { pidAlive: (p) => p !== 999_999 }), SHA, 'reclaim');
    expect(r.kind).toBe('pushed');
    expect(r.lease).toBe('held');
    expect(pushes(f.calls)).toBe(1);
  });

  it('releases the lease after a failed push', async () => {
    const dir = scratch();
    const f = fake(() => ({ code: 1, stdout: '', stderr: 'rejected' }));
    const r = await pushToMain(deps(dir, f.run), SHA, 'fail');
    expect(r.kind).toBe('push-failed');
    expect(existsSync(join(dir, `${PUSH_LEASE}.lease`))).toBe(false);
  });

  it('refuses a non-hex sha without any git call or lease', async () => {
    const dir = scratch();
    const f = fake();
    for (const bad of ['main', '', 'HEAD', 'abc123', `${'a'.repeat(39)}g`]) {
      expect((await pushToMain(deps(dir, f.run), bad, 'bad')).kind).toBe('blocked');
    }
    expect(f.calls).toEqual([]);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('lease fs error: bypassed, push proceeds', async () => {
    const dir = scratch();
    writeFileSync(join(dir, 'file'), 'x'); // a lease dir below a regular file cannot be created
    const f = fake();
    const r = await pushToMain(deps(join(dir, 'file', 'locks'), f.run), SHA, 'fs');
    expect(r.kind).toBe('pushed');
    expect(r.lease).toBe('bypassed');
    expect(pushes(f.calls)).toBe(1);
  });
});

describe('pushToMain with real git', () => {
  const ident = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
  const git = (cwd: string, ...a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', timeout: 60_000, env: ident, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const run: Run = (c, a, cwd) => {
    const r = spawnSync(c, a, { cwd, encoding: 'utf8', timeout: 60_000, env: ident });
    return { code: r.status ?? 1, stdout: r.stdout, stderr: r.stderr };
  };

  it('origin moving between the check and the push: nothing of ours is pushed', async () => {
    const root = scratch();
    const bare = join(root, 'origin.git');
    const a = join(root, 'a');
    const b = join(root, 'b');
    git(root, 'init', '--bare', '-b', 'main', bare);
    git(root, 'clone', bare, a);
    git(a, 'checkout', '-B', 'main');
    git(a, 'commit', '--allow-empty', '-m', 'one');
    git(a, 'push', 'origin', 'main');
    git(root, 'clone', bare, b);
    git(a, 'commit', '--allow-empty', '-m', 'two');
    const sha = git(a, 'rev-parse', 'HEAD');
    const racing: Run = (c, args, cwd, env) => {
      if (args[0] === 'push') { git(b, 'commit', '--allow-empty', '-m', 'rival'); git(b, 'push', 'origin', 'HEAD:main'); }
      return run(c, args, cwd, env);
    };
    const r = await pushToMain(deps(join(root, 'locks'), racing, { repo: a }), sha, 'race');
    expect(r.kind).toBe('push-failed');
    const origin = git(bare, 'rev-parse', 'main');
    expect(origin).not.toBe(sha);
    expect(() => git(bare, 'merge-base', '--is-ancestor', sha, 'main')).toThrow(); // our commit never landed
  });
});

describe('pushToMainSync', () => {
  it('pushes and releases the lease', () => {
    const dir = scratch();
    const f = fake();
    expect(pushToMainSync(deps(dir, f.run), SHA, 'sync').kind).toBe('pushed');
    expect(existsSync(join(dir, `${PUSH_LEASE}.lease`))).toBe(false);
  });

  it('waits through sleepSync, never past the hard stop', () => {
    const dir = scratch();
    let t = 0;
    expect(acquireLease(dir, PUSH_LEASE, { ttlHard: 1e12, heartbeatMs: 1e12, now: () => t, pidAlive: () => true })).not.toBeNull();
    const f = fake();
    const r = pushToMainSync({ ...deps(dir, f.run, { now: () => t, hardStopMs: 20_000 }), sleepSync: (ms) => { t += ms; } }, SHA, 'wait');
    expect(r.kind).toBe('lease-held');
    expect(t).toBeGreaterThanOrEqual(20_000);
    expect(t).toBeLessThan(40_000);
    expect(pushes(f.calls)).toBe(0);
  });

  it('really blocks (Atomics.wait) with the default sleep and still gives lease-held at the hard stop', () => {
    const dir = scratch();
    let t = 0;
    expect(acquireLease(dir, PUSH_LEASE, { ttlHard: 1e12, heartbeatMs: 1e12, now: () => t, pidAlive: () => true })).not.toBeNull();
    const t0 = performance.now();
    const r = pushToMainSync(deps(dir, fake().run, { now: () => (t += 1), hardStopMs: 30 }), SHA, 'block');
    expect(r.kind).toBe('lease-held');
    expect(performance.now() - t0).toBeGreaterThanOrEqual(20);
  });

  it('matches pushToMain outcome kinds for the same fakes', async () => {
    const cases: { name: string; mk: () => { run: Run }; sha: string }[] = [
      { name: 'ok', mk: () => fake(), sha: SHA },
      { name: 'rejected', mk: () => fake(() => ({ code: 1, stdout: '', stderr: 'rejected' })), sha: SHA },
      { name: 'bad sha', mk: () => fake(), sha: 'main' },
      { name: 'fetch fails', mk: () => ({ run: (_c, a) => (a[0] === 'fetch' ? { ...ok, code: 1 } : ok) }), sha: SHA },
      { name: 'on origin', mk: () => ({ run: () => ok }), sha: SHA },
      { name: 'diverged', mk: () => ({ run: () => ({ ...ok, code: 1 }) }), sha: SHA },
    ];
    for (const c of cases) {
      const a = await pushToMain(deps(scratch(), c.mk().run), c.sha, c.name);
      const b = pushToMainSync(deps(scratch(), c.mk().run), c.sha, c.name);
      expect(b, c.name).toEqual(a);
    }
    const dir = join(scratch(), 'file');
    writeFileSync(dir, 'x');
    const a = await pushToMain(deps(join(dir, 'l'), fake().run), SHA, 'fs');
    expect(pushToMainSync(deps(join(dir, 'l'), fake().run), SHA, 'fs')).toEqual(a);
  });
});
