import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { alreadyMerged } from '../../tools/ci/merge-queue-pure';

describe('merge:queue skips a branch already on main', () => {
  it('is true for a merged or no-op branch and false for one with new commits', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(join(resolve('.scratch'), 'mq-skip-'));
    const git = (...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    git('init', '-q', '-b', 'main');
    writeFileSync(join(dir, 'a.txt'), '1');
    git('add', '.');
    git('commit', '-qm', 'a');
    git('branch', 'noop');
    git('checkout', '-qb', 'work');
    writeFileSync(join(dir, 'b.txt'), '2');
    git('add', '.');
    git('commit', '-qm', 'b');
    git('checkout', '-q', 'main');
    expect(alreadyMerged('noop', dir)).toBe(true);
    expect(alreadyMerged('work', dir)).toBe(false);
    git('merge', '--no-ff', '-qm', 'm', 'work');
    expect(alreadyMerged('work', dir)).toBe(true);
  });
});
