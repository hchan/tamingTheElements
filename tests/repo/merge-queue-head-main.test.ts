import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXIT_HEAD_NOT_MAIN, headNotMainMessage } from '../../tools/ci/merge-queue';

describe('merge-queue refuses a non-main HEAD', () => {
  it('pure check', () => {
    expect(headNotMainMessage('main')).toBeUndefined();
    expect(headNotMainMessage('side')).toMatch(/'side', not 'main'/);
    expect(headNotMainMessage('')).toMatch(/detached/);
  });

  it('the CLI exits nonzero and leaves the branch alone when HEAD is on a side branch', () => {
    const scratch = resolve('.scratch', 'mq-head-main');
    mkdirSync(scratch, { recursive: true });
    const dir = mkdtempSync(resolve(scratch, 'repo-'));
    const run = (args: string[]) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    try {
      run(['init', '-b', 'main']);
      run(['commit', '--allow-empty', '-m', 'base']);
      run(['checkout', '-b', 'feat']);
      run(['commit', '--allow-empty', '-m', 'feat work']);
      run(['checkout', '-b', 'side', 'main']);
      const before = run(['rev-parse', 'HEAD']).stdout;
      const r = spawnSync(resolve('node_modules/.bin/tsx'), [resolve('tools/ci/merge-queue.ts'), '--allow-stale', 'feat', 'x'], { cwd: dir, encoding: 'utf8', timeout: 120_000 });
      expect(r.status).toBe(EXIT_HEAD_NOT_MAIN);
      expect(r.stderr).toMatch(/not 'main'/);
      expect(run(['rev-parse', 'HEAD']).stdout).toBe(before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
