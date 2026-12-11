import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FixDeps } from '../../tools/ci/nightly-fix-types';
import { dryPush, dryPushArgs, dryDeps, main, DRY_DIR_REL, REAL_GIT_ALLOW } from '../../tools/ci/nightly-push-dry';
import { pushArgsFor, pushRoute } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');

describe('nightly:push --dry-run', () => {
  let dir: string;
  let calls: string[];
  let out: string;
  let errs: string;
  let envs: Record<string, string | undefined>[];
  let env0: Record<string, string>;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'nightly-push-dry-test-'));
    mkdirSync(join(dir, 'gate'), { recursive: true });
    const st = finishStatus(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 30, 23, 0, 0).toISOString()), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify({ ...st, finishedAt: new Date(2026, 10, 30, 23, 10, 0).toISOString() }));
    calls = [];
    out = '';
    errs = '';
    envs = [];
    env0 = {};
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const deps = (): FixDeps => ({
    env: env0,
    repo: dir,
    statusDir: join(dir, 'gate'),
    now: () => new Date(2026, 10, 30, 23, 30, 0),
    sleep: () => undefined,
    out: (s) => {
      out += s;
    },
    err: (s) => {
      errs += s;
    },
    run: (cmd, args, _cwd, env) => {
      const line = `${cmd} ${args.join(' ')}`;
      calls.push(line);
      envs.push(env);
      const ok = (stdout = '', code = 0) => ({ code, stdout, stderr: '' });
      if (line === `git merge-base --is-ancestor origin/main ${SHA}`) return ok();
      if (line === `git merge-base --is-ancestor ${SHA} origin/main`) return ok('', 1);
      if (line === 'git rev-parse main') return ok(`${SHA}\n`);
      if (line === `git merge-base --is-ancestor ${SHA} main`) return ok();
      if (line === `git rev-list --count origin/main..${SHA}`) return ok('2\n');
      if (line === 'git merge-base --is-ancestor origin/main main') return ok();
      if (line.includes('--git-common-dir')) return ok(`${join(dir, 'real-common')}\n`);
      return ok();
    },
  });

  it('refuses without --dry-run (exit 2) and runs nothing', () => {
    expect(main([], deps())).toBe(2);
    expect(errs).toContain('only --dry-run');
    expect(calls).toEqual([]);
  });
  it('green night: prints the verdict and the command, every push argv built is --dry-run, gate and gh are stubbed', () => {
    const d = deps();
    expect(main(['--dry-run'], d)).toBe(0);
    const pushes = calls.filter((c) => c.startsWith('git push'));
    expect(pushes).toEqual([`git push --dry-run origin ${SHA}:main`]);
    expect(calls.filter((c) => /^git push(?!.*--dry-run)/.test(c))).toEqual([]);
    expect(calls.some((c) => c.startsWith('gh ') || c.includes('gate:commit'))).toBe(false);
    expect(out).toContain('DRY RUN verdict: WOULD PUSH ccccccc');
    expect(out).toContain(`DRY RUN command: git ${pushArgsFor(SHA).join(' ')}`);
  });
  it('writes nothing to the real status dir', () => {
    dryPush(deps());
    expect(existsSync(join(dir, 'gate', 'nightly-push-status.json'))).toBe(false);
    expect(existsSync(join(dir, DRY_DIR_REL, 'nightly-push-status.json'))).toBe(true);
    expect(JSON.parse(readFileSync(join(dir, DRY_DIR_REL, 'nightly-push-status.json'), 'utf8'))).toMatchObject({ pushed: true });
  });
  it('keeps the push lease off the real git common dir (the lease lives in the dry dir)', () => {
    dryPush(deps());
    expect(existsSync(join(dir, 'real-common', 'tte-locks'))).toBe(false);
    expect(calls.some((c) => c.includes('--git-common-dir'))).toBe(false);
    expect(existsSync(join(dir, DRY_DIR_REL, 'tte-locks'))).toBe(true);
  });
  it('a blocker is reported as WOULD NOT PUSH with its reason and no push is run', () => {
    writeFileSync(join(dir, 'gate', 'nightly-precheck.json'), JSON.stringify({ schema: 1, finishedAt: 't', sha: SHA, pass: false, tail: ['FAIL x'] }));
    dryPush(deps());
    expect(out).toContain('WOULD NOT PUSH');
    expect(out).toContain('reason: the 23:00 precheck gate:commit failed');
    expect(calls.some((c) => c.startsWith('git push'))).toBe(false);
  });
  it('copies the PC run ledger: an open PC gate red in the push range blocks the dry run', () => {
    writeFileSync(join(dir, 'gate', 'pc-runs.jsonl'), JSON.stringify({ runId: 'r-red', kind: 'gate', verdict: 'red', sha: SHA }) + '\n');
    dryPush(deps());
    expect(out).toContain('WOULD NOT PUSH');
    expect(out).toContain('open PC gate red ccccccc');
    expect(calls.some((c) => c.startsWith('git push'))).toBe(false);
  });
  it('dryPushArgs only ever yields a --dry-run push and throws on other commands', () => {
    expect(dryPushArgs(pushArgsFor(SHA))).toEqual(['push', '--dry-run', 'origin', `${SHA}:main`]);
    expect(() => dryPushArgs(['fetch'])).toThrow();
  });

  it('allow list: every call that reaches the real runner is read-only git or the rewritten --dry-run push', () => {
    dryPush(deps());
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) {
      const ok = c.startsWith('git push --dry-run ') || REAL_GIT_ALLOW.some((p) => c === `git ${p}` || c.startsWith(`git ${p} `));
      expect(ok, c).toBe(true);
    }
  });
  it('anything else is stubbed or throws: gh, gate, worktree, and a push hidden behind a leading option', () => {
    const real = deps();
    const dry = dryDeps(real, join(dir, 'gate'));
    for (const [cmd, args] of [['gh', ['workflow', 'run']], ['corepack', ['pnpm', 'gate:commit']], ['git', ['worktree', 'add', 'x']], ['git', ['checkout', 'x']]] as const) {
      expect(dry.deps.run(cmd, args, dir, {})).toMatchObject({ code: 0 });
    }
    expect(calls).toEqual([]);
    expect(() => dry.deps.run('git', ['-c', 'x=y', 'push', 'origin', 'a:main'], dir, {})).toThrow();
    expect(calls).toEqual([]);
  });
  it('dryPushArgs throws on -n, --no-dry-run, a second --dry-run and a leading option', () => {
    for (const bad of [['push', '-n', 'o'], ['push', '--no-dry-run', 'o'], ['push', '--dry-run', 'o'], ['-c', 'a=b', 'push', 'o']]) expect(() => dryPushArgs(bad)).toThrow();
  });
  it('strips GIT_DIR and friends from the env of every real call', () => {
    env0 = { GIT_DIR: '/x', GIT_WORK_TREE: '/y', GIT_INDEX_FILE: '/z', KEEP: '1' };
    dryPush(deps());
    expect(envs.length).toBeGreaterThan(0);
    for (const e of envs) {
      expect(e['GIT_DIR'] ?? e['GIT_WORK_TREE'] ?? e['GIT_INDEX_FILE']).toBeUndefined();
      expect(e['KEEP']).toBe('1');
    }
  });
  it('a blocking env var (CI) blocks the push', () => {
    env0 = { CI: '1' };
    dryPush(deps());
    expect(out).toContain('WOULD NOT PUSH');
    expect(out).toMatch(/reason: one of CI/);
  });
  it('WOULD PUSH says gate:commit was not run', () => {
    dryPush(deps());
    expect(out).toContain('(gate:commit not run; assumed to pass)');
  });
  it('a stale status is not the clean path (second chance) unless --assume-fresh', () => {
    const old = finishStatus(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 20, 23, 0, 0).toISOString()), 0, { passed: 3, failed: [], flaky: [] }, [], 'f', 'PC');
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify({ ...old, finishedAt: new Date(2026, 10, 20, 23, 30, 0).toISOString() }));
    dryPush(deps());
    expect(out).toContain('stale');
    expect(out).toContain('second chance');
    expect(calls.some((c) => c.startsWith('git push'))).toBe(false);
  });
  it('a new-red status goes to the second chance (pushLastGreen), not the clean push', () => {
    const red = finishStatus(pendingStatus(SHA, 'raw-1', new Date(2026, 10, 30, 23, 0, 0).toISOString()), 1, { passed: 1, failed: [{ file: 'a.spec.ts', title: 'x' }], flaky: [] }, [], 'f', 'PC');
    writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify({ ...red, finishedAt: new Date(2026, 10, 30, 23, 10, 0).toISOString() }));
    dryPush(deps());
    expect(out).toContain('the real job runs the fix loop first');
    expect(out).toContain('second chance found no sha to push');
  });
  it('pushRoute: clean, second-chance, none', () => {
    const g = finishStatus(pendingStatus(SHA, 'r', 's'), 0, { passed: 1, failed: [], flaky: [] }, [], 'f', 'PC');
    expect(pushRoute({ st: g, usable: true })).toBe('clean');
    expect(pushRoute({ st: g, usable: false })).toBe('second-chance');
    expect(pushRoute({ st: g, usable: false, fx: { sha: SHA, pushed: true } })).toBe('none');
    expect(pushRoute({ st: g, usable: false, fx: { sha: 'd'.repeat(40), pushed: true } })).toBe('second-chance');
    expect(pushRoute({ st: undefined, usable: true })).toBe('none');
  });
});
