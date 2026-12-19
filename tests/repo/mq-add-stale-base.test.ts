import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { MAX_FORK_BEHIND } from '../../tools/ci/merge-queue-pure';

const script = resolve('tools/ci/mq-add.sh');
mkdirSync(resolve('.scratch'), { recursive: true });
const dir = mkdtempSync(join(resolve('.scratch'), 'mq-stale-'));
const queue = join(dir, 'mq.queue');
const repo = join(dir, 'repo');
const git = (...a: string[]): string => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', timeout: 60_000 }).trim();
const commit = (msg: string): void => { git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--allow-empty', '-q', '-m', msg); };
const add = (branch: string): { rc: number | null; err: string; out: string } => {
  const r = spawnSync('sh', [script, branch, 's'], { cwd: repo, encoding: 'utf8', timeout: 60_000, env: { ...process.env, MQ_QUEUE_FILE: queue, TTE_MQ_DIR: dir } });
  return { rc: r.status, err: r.stderr, out: r.stdout };
};

afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

describe('mq-add.sh stale-base refusal', () => {
  it('refuses a base more than the runner limit behind main (74) and accepts a fresh branch', () => {
    mkdirSync(repo);
    git('init', '-q', '-b', 'main');
    commit('root');
    git('checkout', '-q', '-b', 'stale');
    commit('stale work');
    git('checkout', '-q', 'main');
    for (let i = 0; i < MAX_FORK_BEHIND + 5; i++) commit(`m${String(i)}`);
    git('checkout', '-q', '-b', 'fresh', 'main~5');
    commit('fresh work');
    git('checkout', '-q', 'main');

    const stale = add('stale');
    expect(stale.rc).toBe(74);
    expect(stale.err).toContain('refused stale');
    expect(stale.err).toContain(`${String(MAX_FORK_BEHIND + 5)} commits behind main`);
    expect(stale.err).toContain(`limit ${String(MAX_FORK_BEHIND)}`);
    expect(stale.err).toContain('git -C <worktree> merge main');
    expect(() => execFileSync('grep', ['-q', 'stale', queue], { timeout: 60_000 })).toThrow();

    const fresh = add('fresh');
    expect(fresh.rc).toBe(0);
    expect(fresh.out).toContain('mq-add: queued fresh');
  }, 120_000);
});
