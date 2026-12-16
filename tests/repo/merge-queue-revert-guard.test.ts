import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { findSilentReverts, silentRevertMessage, silentRevertsInRepo } from '../../tools/ci/merge-queue-revert-guard';
import { EXIT_SILENT_REVERT, rcEntry } from '../../tools/ci/mq-rc';

mkdirSync('.scratch', { recursive: true });
const root = mkdtempSync(join('.scratch', 'revert-guard-'));
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});
const never = (): boolean => false;

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8', timeout: 30_000 });
  return r.stdout.trim();
}
const put = (cwd: string, f: string, text: string): void => {
  mkdirSync(join(cwd, f, '..'), { recursive: true });
  writeFileSync(join(cwd, f), text);
};

/** Case 1 shape: main gains a test and a doc line after the fork; the branch edits the same doc line, and the merge resolves taking the branch and loses the test. */
function fixture(name: string, evil: boolean): { dir: string; pre: string } {
  const dir = join(root, name);
  mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main');
  put(dir, 'docs/A.md', 'one\ntwo\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  git(dir, 'checkout', '-qb', 'br');
  put(dir, 'docs/A.md', 'one\nbranch two\n');
  put(dir, 'src/b.ts', 'b\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'branch');
  git(dir, 'checkout', '-q', 'main');
  put(dir, 'docs/A.md', 'one\nmain two\n');
  put(dir, 'tests/repo/new.test.ts', 't\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'main moves');
  const pre = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'merge', '--no-ff', '--no-commit', 'br'); // conflicts on docs/A.md
  if (evil) {
    git(dir, 'checkout', '--theirs', 'docs/A.md');
    git(dir, 'rm', '-qf', 'tests/repo/new.test.ts');
  } else {
    put(dir, 'docs/A.md', 'one\nmain branch two\n');
  }
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'merge');
  return { dir, pre };
}

describe('merge:queue silent-revert guard', () => {
  it('flags a deleted main file and a dropped main hunk that the branch did not make', () => {
    const { dir, pre } = fixture('evil', true);
    const found = silentRevertsInRepo(dir, pre, 'br', never);
    expect(found.join('\n')).toContain('tests/repo/new.test.ts: deleted by the merge');
    expect(found.join('\n')).toContain("docs/A.md: result equals the branch's file");
    expect(silentRevertMessage('br', found)).toContain('silently revert');
  });
  it('passes an honest merge of the same branches', () => {
    const { dir, pre } = fixture('honest', false);
    expect(silentRevertsInRepo(dir, pre, 'br', never)).toEqual([]);
  });
  it('lets the branch delete what it deletes and exempts deliberate unions', () => {
    const base = { resultVsPre: [{ path: 'a.ts', status: 'D' }, { path: 'ideas/x.md', status: 'M' }], branchTouched: new Set(['a.ts']), branchDeleted: new Set(['a.ts']), droppedMain: () => true };
    expect(findSilentReverts({ ...base, exempt: (p) => p.startsWith('ideas/') })).toEqual([]);
    expect(findSilentReverts({ ...base, exempt: never })).toHaveLength(1);
    expect(findSilentReverts({ ...base, branchDeleted: new Set(), exempt: (p) => p.startsWith('ideas/') })).toHaveLength(1);
  });
  it('flags a file the merge changes that the branch never touched (evil merge)', () => {
    const input = { resultVsPre: [{ path: 'src/x.ts', status: 'M' }], branchTouched: new Set<string>(), branchDeleted: new Set<string>(), droppedMain: never, exempt: never };
    expect(findSilentReverts(input)).toEqual(["src/x.ts: changed by the merge, but not in the branch's own diff"]);
    expect(findSilentReverts({ ...input, branchTouched: new Set(['src/x.ts']) })).toEqual([]);
  });
  it('has its own rc 20 in the table', () => {
    expect(rcEntry(EXIT_SILENT_REVERT)?.name).toBe('EXIT_SILENT_REVERT');
    expect(EXIT_SILENT_REVERT).toBe(20);
  });
});
