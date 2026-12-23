import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gitClassifyDeps, classCountsText, wpFromSubject, queuedWpMap } from '../../tools/ci/unqueued-classify';
import { unqueuedLine, unqueuedReport } from '../../tools/ci/unqueued-branches';
import { gitInit } from './helpers/git-fixture';
import { scratchDir } from './helpers/scratch-root';

function fixture(): { git: (...a: string[]) => string; dir: string } {
  const dir = scratchDir('unqueued-classify-');
  gitInit(dir, ['-b', 'main']);
  const git = (...a: string[]): string => execFileSync('git', a, { cwd: dir, encoding: 'utf8', timeout: 30_000 });
  const commit = (file: string, text: string, msg: string): void => {
    mkdirSync(join(dir, file, '..'), { recursive: true });
    writeFileSync(join(dir, file), text);
    git('add', '-A');
    git('commit', '-q', '-m', msg);
  };
  commit('base.txt', 'base\n', 'base');
  for (const [branch, file, text] of [
    ['b-inmain', 'inmain.txt', 'x\n'],
    ['b-sup-old', 'ideas/done/wp-sup.md', 'old\n'],
    ['b-sup-new', 'ideas/done/wp-sup.md', 'new\n'],
    ['b-rebuild', 'rebuild.txt', 'r\n'],
    ['b-conflict', 'conflict.txt', 'c\n'],
  ] as const) {
    git('checkout', '-q', '-b', branch, 'main');
    commit(file, text, `work ${branch}`);
  }
  git('checkout', '-q', 'main');
  commit('main-only.txt', 'm\n', 'main moves on'); // otherwise the cherry-pick reuses the very same sha
  git('cherry-pick', 'b-inmain'); // same patch on main, different sha
  return { git, dir };
}

describe('unqueued failed-row classes', () => {
  it('classifies in-main, superseded, rebuild and conflict rows from a throwaway repo', () => {
    const { git } = fixture();
    const log = ['mq: b-inmain rc=7', 'mq: b-sup-old rc=22', 'mq: b-rebuild rc=21', 'mq: b-conflict rc=4', 'mq: b-sup-new rc=0 markers=0'].join('\n');
    const branches = ['b-inmain', 'b-sup-old', 'b-sup-new', 'b-rebuild', 'b-conflict'];
    const r = unqueuedReport({
      branches: () => branches,
      aheadOfMain: (b) => Number(git('rev-list', '--count', `main..${b}`).trim()),
      queueText: () => '',
      logText: () => log,
      classify: gitClassifyDeps(git),
    });
    const byBranch = Object.fromEntries(r.classified.map((c) => [c.branch, c.cls]));
    expect(byBranch).toEqual({ 'b-inmain': 'in-main', 'b-sup-old': 'superseded', 'b-rebuild': 'rebuild', 'b-conflict': 'conflict' });
    expect(classCountsText(r.classified)).toBe('in-main 1, superseded 1, rebuild 1, conflict 1, other 0');
    expect(unqueuedLine(r)).toContain('[in-main 1, superseded 1, rebuild 1, conflict 1, other 0]');
  });
});

describe('WP done on main (in-main by WP)', () => {
  it('classes in-main a failed row whose WP id only appears in a merge subject on main', () => {
    const { git, dir } = fixture();
    // The failed branch closes idea wp-landed; the work landed under another branch (now deleted) as a merge commit.
    git('checkout', '-q', '-b', 'b-landed-old', 'main');
    mkdirSync(join(dir, 'ideas/done'), { recursive: true });
    writeFileSync(join(dir, 'ideas/done/wp-landed.md'), 'first try\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'first try');
    git('checkout', '-q', '-b', 'gone', 'main');
    writeFileSync(join(dir, 'landed.txt'), 'second try\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'second try');
    git('checkout', '-q', 'main');
    git('merge', '--no-ff', '-q', '-m', 'Merge landed thing (wp-landed)', 'gone');
    git('branch', '-D', 'gone');
    const r = unqueuedReport({
      branches: () => ['b-landed-old'],
      aheadOfMain: (b) => Number(git('rev-list', '--count', `main..${b}`).trim()),
      queueText: () => '',
      logText: () => 'mq: b-landed-old rc=7',
      classify: gitClassifyDeps(git),
    });
    expect(r.classified.map((c) => [c.branch, c.wp, c.cls])).toEqual([['b-landed-old', 'wp-landed', 'in-main']]);
  });

  it('classes in-main a failed row whose WP is ideas/done/<WP>.md on main or a commit-subject suffix', () => {
    const { git, dir } = fixture();
    mkdirSync(join(dir, 'ideas/done'), { recursive: true });
    writeFileSync(join(dir, 'ideas/done/wp-filed.md'), 'done\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'file idea');
    git('checkout', '-q', '-b', 'b-subj', 'main');
    writeFileSync(join(dir, 'subj.txt'), 's\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'rebuilt thing (wp-filed)');
    git('checkout', '-q', 'main');
    const r = unqueuedReport({
      branches: () => ['b-subj'],
      aheadOfMain: (b) => Number(git('rev-list', '--count', `main..${b}`).trim()),
      queueText: () => '',
      logText: () => 'mq: b-subj rc=21',
      classify: gitClassifyDeps(git),
    });
    expect(r.classified.map((c) => c.cls)).toEqual(['in-main']);
  });

  it('reads the WP id from the queued subject and parses merge subjects', () => {
    expect(wpFromSubject('Merge a (b) thing (wp-1222c)')).toBe('wp-1222c');
    expect(wpFromSubject('Merge nothing')).toBeUndefined();
    expect(queuedWpMap('br1\tMerge x (wp-a)\nbad\n').get('br1')).toBe('wp-a');
  });
});
