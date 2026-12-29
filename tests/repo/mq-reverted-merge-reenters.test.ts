import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { directTsxPath } from '../support/direct-tsx-testkit';
import { parseReverted, recordRevertedMerge, revertedRefusal } from '../../tools/ci/mq-reverted-shas';

const script = resolve('tools/ci/mq-add.sh');
const fastPath = directTsxPath();

function tempRepo(prefix: string): { repo: string; git: (...a: string[]) => string } {
  mkdirSync('.scratch', { recursive: true });
  const repo = mkdtempSync(join(resolve('.scratch'), prefix));
  const git = (...a: string[]): string => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('config', 'commit.gpgsign', 'false');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  return { repo, git };
}

function mqAdd(repo: string, branch: string, file: string, env: Record<string, string> = {}) {
  return spawnSync('/bin/sh', [script, branch], { cwd: repo, env: { ...process.env, PATH: fastPath, TTE_MQ_DIR: repo, MQ_QUEUE_FILE: '', MQ_REVERTED_SHAS_FILE: file, ...env }, encoding: 'utf8', timeout: 120_000 });
}

/** Merge branch `a` with --no-ff, as the queue does; returns the merge sha. */
function mergeA(git: (...a: string[]) => string): string {
  git('checkout', '-q', '-b', 'a');
  git('commit', '-q', '--allow-empty', '-m', 'Add A (a-1)');
  git('checkout', '-q', 'main');
  git('merge', '-q', '--no-ff', '-m', 'Merge A (a-1)', 'a');
  return git('rev-parse', 'HEAD');
}

describe('mq-reverted-shas: a reverted merge cannot re-enter through another branch', () => {
  it('the revert step records the branch tip, and the queue refuses a branch B that merged main-with-A', () => {
    const { repo, git } = tempRepo('mq-reverted-b-');
    const file = join(repo, 'reverted.txt');
    const mergeSha = mergeA(git);
    const tipA = git('rev-parse', 'a');
    git('checkout', '-q', '-b', 'b'); // B is cut while main briefly carries A
    git('commit', '-q', '--allow-empty', '-m', 'Add B (b-1)');
    git('checkout', '-q', 'main');
    expect(recordRevertedMerge(repo, mergeSha, 'a', file)).toBe(tipA); // the rc=21 revert step, before the reset
    git('reset', '-q', '--hard', 'HEAD~1');
    expect(parseReverted(readFileSync(file, 'utf8'))).toEqual([{ sha: tipA, branch: 'a' }]);

    const text = readFileSync(file, 'utf8');
    expect(revertedRefusal(repo, 'b', text)).toContain(tipA.slice(0, 9));
    const r = mqAdd(repo, 'b', file);
    expect(r.status).toBe(79);
    expect(r.stderr).toContain('merge-queue-reverted');
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
    expect(mqAdd(repo, 'b', file, { MQ_ADD_ALLOW_REVERTED: '1', MQ_ADD_ALLOW_STRAY: '1' }).status).toBe(0);
  });

  it('does not refuse a branch without the reverted sha, nor one whose reverted commit later reached main', () => {
    const { repo, git } = tempRepo('mq-reverted-ok-');
    const file = join(repo, 'reverted.txt');
    const mergeSha = mergeA(git);
    const tipA = git('rev-parse', 'a');
    git('checkout', '-q', '-b', 'c', 'main~1');
    git('commit', '-q', '--allow-empty', '-m', 'Add C (c-1)');
    git('checkout', '-q', 'main');
    recordRevertedMerge(repo, mergeSha, 'a', file);
    expect(revertedRefusal(repo, 'c', readFileSync(file, 'utf8'))).toBeUndefined();
    git('checkout', '-q', '-b', 'd');
    git('commit', '-q', '--allow-empty', '-m', 'Add D (d-1)');
    git('checkout', '-q', 'main'); // A is still on main here (never reset): a listed sha on main is not a hit
    expect(revertedRefusal(repo, 'd', readFileSync(file, 'utf8'))).toBeUndefined();
    expect(tipA).toHaveLength(40);
  });
});

describe('mq-reverted-shas: many recorded reverts', () => {
  it('starts git the same few times for 60 entries, and only refuses for a sha the branch carries off main', () => {
    const { repo, git } = tempRepo('mq-reverted-many-');
    git('checkout', '-q', '-b', 'b');
    git('commit', '-q', '--allow-empty', '-m', 'Carried (x-1)');
    const carried = git('rev-parse', 'HEAD');
    git('commit', '-q', '--allow-empty', '-m', 'Add B (b-1)');
    git('checkout', '-q', 'main');
    const onMain = git('rev-parse', 'main');
    const gone = Array.from({ length: 58 }, (_, i) => `${(i + 1).toString(16).padStart(40, 'e')}  # branch=gone-${String(i)} rc=21`);
    const text = [...gone, `${onMain}  # branch=m rc=21`, `${carried.slice(0, 9)}  # branch=x rc=21`].join('\n');
    const trace = join(repo, 'git-trace.log');
    vi.stubEnv('GIT_TRACE', trace);
    let msg: string | undefined;
    try {
      msg = revertedRefusal(repo, 'b', text);
    } finally {
      vi.unstubAllEnvs();
    }
    expect(msg).toBe(`mq-add: REFUSED b: contains merge-queue-reverted commit(s) not on main (rc=21):\n  ${carried.slice(0, 9)} (branch x)\nRebuild by cherry-picking \`git log --no-merges main..b\` onto fresh main (MQ_ADD_ALLOW_REVERTED=1 overrides).`);
    expect(readFileSync(trace, 'utf8').split('\n').filter((l) => l.includes('trace: built-in: git ')).length).toBeLessThanOrEqual(2);
    expect(revertedRefusal(repo, 'b', gone.join('\n'))).toBeUndefined(); // shas no longer in the repo
  });
});

describe('mq-reverted-shas: rc=21 re-queue refusal', () => {
  it('refuses the branch reverted at this tip, allows it once it has a new commit', () => {
    const { repo, git } = tempRepo('mq-reverted-own-');
    const file = join(repo, 'reverted.txt');
    const mergeSha = mergeA(git);
    recordRevertedMerge(repo, mergeSha, 'a', file);
    git('reset', '-q', '--hard', 'HEAD~1');
    const r = mqAdd(repo, 'a', file);
    expect(r.status).toBe(79);
    expect(r.stderr).toContain('no new commits since');
    expect(existsSync(join(repo, 'mq.queue'))).toBe(false);
    git('checkout', '-q', 'a');
    git('commit', '-q', '--allow-empty', '-m', 'Fix the red (a-1)');
    expect(mqAdd(repo, 'a', file, { PATH: process.env['PATH'] ?? '' }).status).toBe(0); // the real corepack launch, end to end
  });
});

describe('merge-queue.ts wiring', () => {
  it('records the reverted tip on the rc=21 path before it resets main', () => {
    const src = readFileSync('tools/ci/merge-queue.ts', 'utf8');
    const line = src.split('\n').find((l) => l.includes('EXIT_NEW_REPO_RED;') && l.includes('repoRed?.fresh.length')) ?? '';
    expect(line.indexOf('recordRevertedMerge(')).toBeGreaterThan(-1);
    expect(line.indexOf('recordRevertedMerge(')).toBeLessThan(line.indexOf('resetIfOurs('));
  });
  it('writes the file format the guard parses', () => {
    expect(parseReverted('# c\nabcdef1234  # branch=x rc=21\n')).toEqual([{ sha: 'abcdef1234', branch: 'x' }]);
  });
});
