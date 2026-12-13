import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAX_RECENT_FILES, failedTestLines, recentMergeCount, recentMergeFiles, recentRedLine, recentTestFiles } from '../../tools/ci/merge-queue-recent';

const yes = (): boolean => true;

describe('recentTestFiles', () => {
  it('selects tests/repo tests from every merge, deduplicated, newest first; ignores non-tests', () => {
    const got = recentTestFiles([['tests/repo/b.test.ts', 'src/x.ts', 'docs/a.md', 'tests/unit/c.test.ts'], ['tests/repo/a.test.ts', 'tests/repo/b.test.ts']], yes);
    expect(got).toEqual(['tests/repo/b.test.ts', 'tests/repo/a.test.ts']);
  });
  it('skips files that no longer exist', () => {
    expect(recentTestFiles([['tests/repo/gone.test.ts']], () => false)).toEqual([]);
  });
  it('honours the cap, keeping the newest', () => {
    const many = Array.from({ length: 100 }, (_, i) => `tests/repo/t${String(i)}.test.ts`);
    const got = recentTestFiles([many.slice(0, 50), many.slice(50)], yes);
    expect(got).toHaveLength(MAX_RECENT_FILES);
    expect(got[0]).toBe('tests/repo/t0.test.ts');
    expect(recentTestFiles([many], yes, 3)).toEqual(many.slice(0, 3));
  });
  it('MQ_RECENT_MERGES overrides the default of 10', () => {
    expect(recentMergeCount({})).toBe(10);
    expect(recentMergeCount({ MQ_RECENT_MERGES: '3' })).toBe(3);
    expect(recentMergeCount({ MQ_RECENT_MERGES: 'x' })).toBe(10);
  });
  it('MQ_RECENT_MERGES rejects hex, exponent, padded, signed and zero values', () => {
    for (const bad of ['0x10', '1e1', ' 5 ', '+5', '-3', '0', '', '2.0']) expect(recentMergeCount({ MQ_RECENT_MERGES: bad }), bad).toBe(10);
  });
});

describe('red line', () => {
  it('names the failing files and tests', () => {
    const out = ' FAIL  |repo| tests/repo/a.test.ts > ledger > works\nok\n FAIL  |repo| tests/repo/a.test.ts > ledger > works\n';
    expect(failedTestLines(out)).toEqual(['FAIL  |repo| tests/repo/a.test.ts > ledger > works']);
    expect(recentRedLine(['tests/repo/a.test.ts'], out)).toContain('tests/repo/a.test.ts > ledger > works');
  });
});

describe('recentMergeFiles on a fake history', () => {
  it('reads files added or changed by the last merges, newest first', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'mqrecent-'));
    const g = (...a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    g('init', '-q', '-b', 'main');
    mkdirSync(join(dir, 'tests/repo'), { recursive: true });
    writeFileSync(join(dir, 'README.md'), 'x');
    g('add', '-A');
    g('commit', '-q', '-m', 'base');
    for (const name of ['a', 'b']) {
      const f = `tests/repo/${name}.test.ts`;
      g('checkout', '-q', '-b', name);
      writeFileSync(join(dir, f), 'x');
      writeFileSync(join(dir, 'src.ts'), name);
      g('add', '-A');
      g('commit', '-q', '-m', f);
      g('checkout', '-q', 'main');
      g('merge', '-q', '--no-ff', '-m', `Merge ${f}`, name);
    }
    const per = recentMergeFiles(10, dir);
    expect(per).toHaveLength(2);
    expect(recentTestFiles(per, yes)).toEqual(['tests/repo/b.test.ts', 'tests/repo/a.test.ts']);
    expect(recentTestFiles(recentMergeFiles(1, dir), yes)).toEqual(['tests/repo/b.test.ts']);
  });
});
