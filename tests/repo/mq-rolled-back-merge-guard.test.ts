import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MQ_ADD_ROLLED_BACK_MERGE } from '../../tools/ci/mq-rc';
import { mergeMadeShas, parseReflog, rolledBackRefusal } from '../../tools/ci/rolled-back-merges';

const guard = resolve('tools/ci/mq-add-guard.ts');

function setup(): { repo: string; badMerge: string } {
  mkdirSync('.scratch', { recursive: true });
  const repo = mkdtempSync(join(resolve('.scratch'), 'rolled-back-'));
  const git = (...a: string[]): string => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  git('config', 'commit.gpgsign', 'false');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  git('checkout', '-q', '-b', 'a');
  git('commit', '-q', '--allow-empty', '-m', 'Add A (a-1)');
  git('checkout', '-q', 'main');
  const before = git('rev-parse', 'HEAD');
  git('merge', '-q', '--no-ff', '-m', 'Merge A (a-1)', 'a');
  const badMerge = git('rev-parse', 'HEAD');
  git('checkout', '-q', '-b', 'leaky'); // cut while main carries the merge
  git('commit', '-q', '--allow-empty', '-m', 'Leaky work (leaky-1)');
  git('checkout', '-q', '-b', 'clean', before);
  git('commit', '-q', '--allow-empty', '-m', 'Clean work (clean-1)');
  git('checkout', '-q', 'main');
  git('reset', '-q', '--hard', before); // merge:queue rolls back
  return { repo, badMerge };
}

function runGuard(repo: string, branch: string) {
  return spawnSync(resolve('node_modules/.bin/tsx'), [guard, 'guard', branch, repo], { cwd: repo, encoding: 'utf8', timeout: 120_000, env: { ...process.env, MQ_REVERTED_SHAS_FILE: join(repo, 'none.txt'), MQ_ADD_ALLOW_STRAY: '1' } });
}

describe('rolled-back merge guard', () => {
  it('parses the reflog and keeps only real merges', () => {
    const e = parseReflog("aaa\tmerge a: Merge made by the 'ort' strategy.\nbbb\treset: moving to x\nccc\tmerge b: Fast-forward");
    expect(mergeMadeShas(e)).toEqual(['aaa']);
  });

  it('refuses a branch that carries the rolled-back merge, names it, and passes a clean branch', () => {
    const { repo, badMerge } = setup();
    const msg = rolledBackRefusal(repo, 'leaky', {});
    expect(msg).toContain(badMerge.slice(0, 9));
    expect(msg).toContain('Merge A (a-1)');
    expect(msg).toContain('git checkout main --');
    expect(rolledBackRefusal(repo, 'clean', {})).toBeUndefined();
    expect(rolledBackRefusal(repo, 'leaky', { MQ_ADD_ALLOW_ROLLED_BACK: '1' })).toBeUndefined();
  });

  it('mq-add-guard exits 80 for the leaky branch and 0 for the clean one', () => {
    const { repo } = setup();
    const bad = runGuard(repo, 'leaky');
    expect(bad.status, bad.stderr).toBe(MQ_ADD_ROLLED_BACK_MERGE);
    expect(bad.stderr).toContain('rolled back');
    expect(runGuard(repo, 'clean').status).toBe(0);
  });
});
