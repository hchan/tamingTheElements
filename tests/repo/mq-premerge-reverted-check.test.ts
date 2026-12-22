import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXIT_REVERTED_SHA, rcEntry } from '../../tools/ci/mq-rc';
import { premergeRevertedRefusal } from '../../tools/ci/mq-reverted-shas';

describe('merge-time reverted-sha check (mq-premerge-reverted-check-1220)', () => {
  it('refuses a branch queued before its tip was recorded as reverted', () => {
    mkdirSync('.scratch', { recursive: true });
    const repo = mkdtempSync(join(resolve('.scratch'), 'mq-premerge-'));
    const git = (...a: string[]): string => execFileSync('git', a, { cwd: repo, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 }).trim();
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 't@example.com');
    git('config', 'user.name', 't');
    git('config', 'commit.gpgsign', 'false');
    git('commit', '-q', '--allow-empty', '-m', 'base');
    git('checkout', '-q', '-b', 'b');
    git('commit', '-q', '--allow-empty', '-m', 'Add B (b-1)');
    git('checkout', '-q', 'main');
    const file = join(repo, 'reverted.txt');
    appendFileSync(file, '');
    expect(premergeRevertedRefusal(repo, 'b', readFileSync(file, 'utf8'), {})).toBeUndefined(); // queued: nothing recorded yet
    appendFileSync(file, `${git('rev-parse', 'b')}  # branch=b rc=21\n`); // the revert lands after queueing
    const msg = premergeRevertedRefusal(repo, 'b', readFileSync(file, 'utf8'), {});
    expect(msg).toContain('merge:queue: REFUSED');
    expect(msg).toContain('reverted by the queue');
    expect(premergeRevertedRefusal(repo, 'b', readFileSync(file, 'utf8'), { MQ_ADD_ALLOW_REVERTED: '1' })).toBeUndefined();
  });

  it('has its own rc with a why, and merge-queue.ts returns it', () => {
    expect(EXIT_REVERTED_SHA).toBe(22);
    expect(rcEntry(22)?.why).toBeTruthy();
    expect(readFileSync('tools/ci/merge-queue.ts', 'utf8')).toMatch(/premergeRevertedRefusal[\s\S]{0,400}EXIT_REVERTED_SHA/);
  });
});
