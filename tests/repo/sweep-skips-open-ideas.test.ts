import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { moveMergedIdeas } from '../../tools/ci/idea-move-stale';
import { ideaHasOpenWork, queuedDoneChecker } from '../../tools/ci/pool-done';

let dir = '';
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ''; });
const git = (...a: string[]): string =>
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8', timeout: 60_000 });
const gitIn = (a: string[], input?: string, binary?: boolean): string => execFileSync('git', ['-C', dir, ...a], { encoding: binary ? 'latin1' : 'utf8', input, timeout: 60_000 });
const fm = (extra = ''): string => `---\nstatus: idea\nadded: 2026-12-01\nsim: no\nsize: S\n${extra}---\n\n# x\n`;

describe('ideaHasOpenWork', () => {
  it('reads the last Progress note and open blocked-by deps', () => {
    const open = (s: string): boolean => ideaHasOpenWork(s, (d) => d === 'dep');
    expect(open(`${fm()}\n## Progress (a)\n- Done: x. Open: y.\n`)).toBe(true);
    expect(open(`${fm()}\n## Progress (a)\n- Open: y.\n## Progress (b)\n- Done: all.\n`)).toBe(false);
    expect(open(fm('blocked-by: dep\n'))).toBe(true);
    expect(open(fm('blocked-by: other\n'))).toBe(false);
  });
});

describe('sweep and pool:check skip open ideas', () => {
  it('keeps a merged idea with an Open: note in brainstorm, and ignores a rename-only done branch', () => {
    dir = mkdtempSync(join(resolve('.scratch'), 'sweep-open-'));
    git('init', '-q', '-b', 'main');
    mkdirSync(join(dir, 'ideas/brainstorm'), { recursive: true });
    mkdirSync(join(dir, 'ideas/done'), { recursive: true });
    writeFileSync(join(dir, 'ideas/brainstorm/openy.md'), `${fm()}\n## Progress (a)\n- Open: more.\n`);
    writeFileSync(join(dir, 'ideas/brainstorm/clean.md'), fm());
    writeFileSync(join(dir, 'ideas/done/.keep'), '');
    git('add', '-A'); git('commit', '-q', '-m', 'seed');
    for (const s of ['openy', 'clean']) {
      git('checkout', '-q', '-b', `w-${s}`); git('commit', '-q', '--allow-empty', '-m', `work ${s}`);
      git('checkout', '-q', 'main'); git('merge', '-q', '--no-ff', '-m', `Merge ${s} (${s})`, `w-${s}`);
    }
    expect(moveMergedIdeas(dir, { dryRun: true }).moved).toEqual(['clean']);
    // a branch that only renames the open idea to done: not "done on unmerged branch"
    git('checkout', '-q', '-b', 'sweep'); git('mv', 'ideas/brainstorm/openy.md', 'ideas/done/openy.md'); git('commit', '-q', '-am', 'sweep'); git('checkout', '-q', 'main');
    expect(queuedDoneChecker('own', gitIn)('openy')).toBeUndefined();
  });

  it('still counts a done branch that ships code', () => {
    dir = mkdtempSync(join(resolve('.scratch'), 'sweep-open-'));
    git('init', '-q', '-b', 'main');
    mkdirSync(join(dir, 'ideas/brainstorm'), { recursive: true });
    mkdirSync(join(dir, 'ideas/done'), { recursive: true });
    writeFileSync(join(dir, 'ideas/brainstorm/real.md'), fm());
    writeFileSync(join(dir, 'ideas/done/.keep'), '');
    git('add', '-A'); git('commit', '-q', '-m', 'seed');
    git('checkout', '-q', '-b', 'work'); git('mv', 'ideas/brainstorm/real.md', 'ideas/done/real.md');
    writeFileSync(join(dir, 'code.ts'), 'export {};\n'); git('add', '-A'); git('commit', '-q', '-m', 'real work'); git('checkout', '-q', 'main');
    expect(queuedDoneChecker('own', gitIn)('real')).toContain('done on unmerged branch work');
  });
});
