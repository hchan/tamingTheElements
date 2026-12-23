import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gitClassifyDeps, classCountsText } from '../../tools/ci/unqueued-classify';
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
