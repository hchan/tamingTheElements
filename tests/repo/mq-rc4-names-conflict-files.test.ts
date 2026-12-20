import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { conflictEntries, conflictSuffix, takeConflicts, writeConflicts } from '../../tools/ci/mq-repo-red-note';

mkdirSync(resolve('.scratch'), { recursive: true });
const root = mkdtempSync(join(resolve('.scratch'), 'mq-rc4-'));
const git = (cwd: string, ...a: string[]): string =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', stdio: 'pipe', timeout: 60_000 });

describe('mq rc=4 names the conflicting files', () => {
  afterAll(() => { rmSync(root, { recursive: true, force: true }); });

  it('flags a modify/delete conflict from a real temp repo merge', () => {
    const d = join(root, 'r');
    mkdirSync(d);
    git(d, 'init', '-q', '-b', 'main');
    writeFileSync(join(d, 'a.test.ts'), 'one\n');
    writeFileSync(join(d, 'b.txt'), 'one\n');
    git(d, 'add', '.');
    git(d, 'commit', '-q', '-m', 'base');
    git(d, 'checkout', '-q', '-b', 'br');
    writeFileSync(join(d, 'a.test.ts'), 'branch\n');
    writeFileSync(join(d, 'b.txt'), 'branch\n');
    git(d, 'commit', '-qam', 'edit');
    git(d, 'checkout', '-q', 'main');
    git(d, 'rm', '-q', 'a.test.ts');
    writeFileSync(join(d, 'b.txt'), 'main\n');
    git(d, 'commit', '-qam', 'delete');
    expect(() => git(d, 'merge', '--no-ff', 'br', '-m', 'm')).toThrow();
    expect(conflictEntries(git(d, 'status', '--porcelain')).sort()).toEqual(['a.test.ts (modify/delete)', 'b.txt']);
  });

  it('builds the suffix for rc 4 only, with a cap', () => {
    expect(conflictSuffix(4, ['a (modify/delete)', 'b'])).toBe(' conflicts=a (modify/delete), b');
    expect(conflictSuffix(4, ['1', '2', '3', '4', '5', '6', '7'])).toBe(' conflicts=1, 2, 3, 4, 5 (+2 more)');
    expect(conflictSuffix(5, ['a'])).toBe('');
    expect(conflictSuffix(4, [])).toBe('');
  });

  it('round-trips through the note file and clears it', () => {
    writeConflicts(root, ['x.ts']);
    expect(takeConflicts(root)).toEqual(['x.ts']);
    expect(takeConflicts(root)).toEqual([]);
  });
});
