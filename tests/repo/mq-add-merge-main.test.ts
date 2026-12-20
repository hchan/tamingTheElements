import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { gitInit } from './helpers/git-fixture';
import { MQ_ADD_NOT_QUEUED_RC, TIERS_FILE, gitDeps, mergeMainIfBehind, mergeTiers, type MergeMainDeps } from '../../tools/ci/mq-add-merge-main';

const fake = (o: Partial<MergeMainDeps> & { log?: string[] }): MergeMainDeps => ({
  behind: () => 3,
  worktreeOf: () => '/wt',
  dirtyFiles: () => [],
  merge: () => { o.log?.push('merge'); return true; },
  conflictFiles: () => ['a.ts', 'b.ts'],
  abort: () => { o.log?.push('abort'); },
  ...o,
});

describe('mergeMainIfBehind (injected git)', () => {
  it('up to date: no merge, no message', () => {
    const log: string[] = [];
    expect(mergeMainIfBehind('b', fake({ behind: () => 0, log }))).toEqual({ rc: 0 });
    expect(log).toEqual([]);
  });
  it('behind and clean: merges and reports the count', () => {
    const log: string[] = [];
    expect(mergeMainIfBehind('b', fake({ log }))).toEqual({ rc: 0, message: 'mq-add: merged main into b (3 commits behind)' });
    expect(log).toEqual(['merge']);
  });
  it('conflict: aborts the merge and refuses with exit 4', () => {
    const log: string[] = [];
    const r = mergeMainIfBehind('b', fake({ merge: () => { log.push('merge'); return false; }, log }));
    expect(r).toEqual({ rc: MQ_ADD_NOT_QUEUED_RC, message: 'mq-add: NOT queued (stale, conflicts in: a.ts, b.ts)' });
    expect(MQ_ADD_NOT_QUEUED_RC).toBe(4);
    expect(log).toEqual(['merge', 'abort']);
  });
  it('dirty worktree: never merges and refuses', () => {
    const log: string[] = [];
    const r = mergeMainIfBehind('b', fake({ dirtyFiles: () => ['x.ts'], log }));
    expect(r.rc).toBe(4);
    expect(r.message).toContain('NOT queued (stale');
    expect(log).toEqual([]);
  });
  it('no own worktree: left to the stale-base check', () => {
    expect(mergeMainIfBehind('b', fake({ worktreeOf: () => undefined }))).toEqual({ rc: 0 });
  });
});

describe('test-tiers.json auto-resolve', () => {
  const t = (files: Record<string, string>): string => JSON.stringify({ schema: 1, files }, null, 2) + '\n';
  it('mergeTiers keeps both sides added lines and honours deletions', () => {
    const out = mergeTiers(t({ 'a.spec.ts': 'P1', 'old.spec.ts': 'P1' }), t({ 'a.spec.ts': 'P1', 'old.spec.ts': 'P1', 'b.spec.ts': 'P2' }), t({ 'a.spec.ts': 'P1', 'c.spec.ts': 'P2' }));
    expect((JSON.parse(out as string) as { files: unknown }).files).toEqual({ 'a.spec.ts': 'P1', 'b.spec.ts': 'P2', 'c.spec.ts': 'P2' });
    expect(mergeTiers('{', t({}), t({}))).toBeUndefined();
  });
  it('a conflict only in test-tiers.json is resolved, syncs durations and queues', () => {
    const log: string[] = [];
    const r = mergeMainIfBehind('b', fake({ merge: () => false, conflictFiles: () => [TIERS_FILE], resolveTiers: () => { log.push('resolve'); return true; }, syncDurations: () => { log.push('sync'); }, log }));
    expect(r.rc).toBe(0);
    expect(log).toEqual(['resolve', 'sync']);
    const o = fake({ merge: () => false, conflictFiles: () => [TIERS_FILE, 'x.ts'], resolveTiers: () => true, log });
    expect(mergeMainIfBehind('b', o).rc).toBe(4);
  });
});

describe('mq-add.sh merges main when behind (real git)', () => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  const dir = mkdtempSync(join(resolve('.scratch'), 'mq-mm-'));
  afterAll(() => { rmSync(dir, { recursive: true, force: true }); });
  const repo = join(dir, 'repo');
  const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', timeout: 60_000 }).trim();
  const add = (wt: string, branch: string) => spawnSync('sh', [resolve('tools/ci/mq-add.sh'), branch, 's'], {
    cwd: wt, encoding: 'utf8', timeout: 120_000, env: { ...process.env, MQ_QUEUE_FILE: join(dir, 'q'), TTE_MQ_DIR: dir },
  });
  const commitFile = (cwd: string, f: string, body: string) => { writeFileSync(join(cwd, f), body); git(cwd, 'add', f); git(cwd, 'commit', '-q', '-m', `edit ${f}`); };

  it('conflict: refuses with exit 4 and leaves the worktree clean', () => {
    mkdirSync(repo);
    gitInit(repo, ['-b', 'main']);
    commitFile(repo, 'a.txt', 'base\n');
    const wt = join(dir, 'wt-conf');
    git(repo, 'worktree', 'add', '-q', '-b', 'conf', wt);
    commitFile(wt, 'a.txt', 'branch\n');
    commitFile(repo, 'a.txt', 'main\n');
    const r = add(wt, 'conf');
    expect(r.status).toBe(4);
    expect(r.stderr).toContain('mq-add: NOT queued (stale, conflicts in: a.txt)');
    expect(git(wt, 'status', '--porcelain')).toBe('');
  });

  it('clean: merges main into the branch worktree before queueing', () => {
    const wt = join(dir, 'wt-ok');
    git(repo, 'worktree', 'add', '-q', '-b', 'ok', wt, 'main~1');
    commitFile(wt, 'b.txt', 'b\n');
    const r = add(wt, 'ok');
    expect(r.stdout).toContain('mq-add: merged main into ok (1 commits behind)');
    expect(git(repo, 'rev-list', '--count', 'ok..main')).toBe('0');
  });

  it('dirty worktree: refuses with exit 4 and does not merge', () => {
    commitFile(repo, 'c.txt', 'c\n');
    const wt = join(dir, 'wt-dirty');
    git(repo, 'worktree', 'add', '-q', '-b', 'dirty', wt, 'main~1');
    commitFile(wt, 'd.txt', 'd\n');
    writeFileSync(join(wt, 'd.txt'), 'changed\n');
    const r = add(wt, 'dirty');
    expect(r.status).toBe(4);
    expect(r.stderr).toContain('NOT queued (stale, uncommitted changes in: d.txt)');
  });
});

describe('stray base commits are rebuilt (real git)', () => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  const dir = mkdtempSync(join(resolve('.scratch'), 'mq-stray-'));
  afterAll(() => { rmSync(dir, { recursive: true, force: true }); });
  const repo = join(dir, 'repo');
  const git = (cwd: string, ...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', timeout: 60_000 }).trim();
  const commitFile = (cwd: string, f: string, body: string, msg: string) => { writeFileSync(join(cwd, f), body); git(cwd, 'add', f); git(cwd, 'commit', '-q', '-m', msg); };

  it('a commit main dropped is removed; the branch keeps only its own commit', () => {
    mkdirSync(repo);
    gitInit(repo, ['-b', 'main']);
    commitFile(repo, 'a.txt', 'base\n', 'base (base)');
    commitFile(repo, 'dropped.txt', 'x\n', 'Merge dropped work (dropped-wp)');
    const wt = join(dir, 'wt-stray');
    git(repo, 'worktree', 'add', '-q', '-b', 'stray', wt);
    commitFile(wt, 'own.txt', 'own\n', 'Own work (own-wp)');
    git(repo, 'reset', '-q', '--hard', 'main~1'); // the queue reverted the merge: main dropped the commit
    commitFile(repo, 'later.txt', 'l\n', 'Later (later-wp)');
    const r = mergeMainIfBehind('stray', gitDeps(repo));
    expect(r.rc).toBe(0);
    expect(git(repo, 'log', '--format=%s', 'main..stray')).toBe('Own work (own-wp)');
    expect(git(repo, 'rev-list', '--count', 'stray..main')).toBe('0');
    expect(git(wt, 'ls-files')).not.toContain('dropped.txt');
    expect(git(wt, 'ls-files')).toContain('own.txt');
  });
});

describe('missing worktree', () => {
  it('git status failing in a pruned worktree refuses cleanly instead of crashing', () => {
    const runner = (_cwd: string, ...args: string[]) => (args[0] === 'worktree'
      ? { stdout: 'worktree /main\n\nworktree /gone\nbranch refs/heads/b\n', status: 0 }
      : args[0] === 'rev-list' ? { stdout: '3\n', status: 0 } : { stdout: undefined, status: 128 });
    const r = mergeMainIfBehind('b', gitDeps('/main', runner));
    expect(r.rc).toBe(MQ_ADD_NOT_QUEUED_RC);
    expect(r.message).toBe('mq-add: NOT queued (worktree for b missing; run `git worktree add <path> b`)');
  });
});
