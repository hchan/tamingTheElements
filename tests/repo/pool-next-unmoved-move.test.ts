import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { moveMergedIdeas } from '../../tools/ci/idea-move-stale';

let dir = '';
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ''; });

const git = (...a: string[]): string =>
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' });

/** A real --no-ff merge commit (the tool reads `git log --merges`). */
function mergeCommit(subject: string): void {
  const b = `b${Math.random().toString(36).slice(2)}`;
  git('checkout', '-q', '-b', b);
  git('commit', '-q', '--allow-empty', '-m', `work ${b}`);
  git('checkout', '-q', 'main');
  const f = join(dir, '.git', 'msg.txt');
  writeFileSync(f, `${subject}\n`);
  git('merge', '-q', '--no-ff', '-F', f, b);
}

function fixture(): void {
  dir = mkdtempSync(join(resolve('.scratch'), 'idea-move-stale-'));
  git('init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'ideas/brainstorm'), { recursive: true });
  mkdirSync(join(dir, 'ideas/done'), { recursive: true });
  for (const s of ['foo', 'bar', 'dirty']) writeFileSync(join(dir, `ideas/brainstorm/${s}.md`), `---\nstatus: idea\nadded: 2026-12-01\nsim: no\nsize: S\n---\n\n# ${s}\n`);
  writeFileSync(join(dir, 'ideas/done/.keep'), '');
  git('add', '-A');
  git('commit', '-q', '-m', 'seed');
  mergeCommit('Merge foo (foo)');
  mergeCommit('Merge dirty (dirty)');
  writeFileSync(join(dir, 'ideas/brainstorm/dirty.md'), 'local edit\n');
}

describe('moveMergedIdeas', () => {
  it('moves a merged idea to done with status: done, skips unmerged and dirty ones, and is idempotent', () => {
    fixture();
    const r = moveMergedIdeas(dir);
    expect(r).toEqual({ moved: ['foo'], skippedDirty: ['dirty'], skippedClaimed: [] });
    expect(existsSync(join(dir, 'ideas/brainstorm/foo.md'))).toBe(false);
    expect(readFileSync(join(dir, 'ideas/done/foo.md'), 'utf8')).toContain('status: done');
    expect(existsSync(join(dir, 'ideas/brainstorm/bar.md'))).toBe(true);
    expect(existsSync(join(dir, 'ideas/brainstorm/dirty.md'))).toBe(true);
    expect(moveMergedIdeas(dir)).toEqual({ moved: [], skippedDirty: ['dirty'], skippedClaimed: [] });
  });

  it('does not throw when merge subjects exceed the 1 MiB default buffer', () => {
    fixture();
    mergeCommit(`Merge huge (huge) ${'x'.repeat(1_100_000)}`);
    expect(moveMergedIdeas(dir, { dryRun: true }).moved).toEqual(['foo']);
  });

  it('only reads merge subjects (plain commits named like a merge do not count)', () => {
    fixture();
    git('commit', '-q', '--allow-empty', '-m', 'Merge bar (bar)');
    expect(moveMergedIdeas(dir, { dryRun: true }).moved).toEqual(['foo']);
  });

  it('leaves a merged idea with a claim lock in brainstorm and lists it in skippedClaimed', () => {
    fixture();
    mkdirSync(join(dir, '.git', 'tte-gate', 'idea-claims', 'foo'), { recursive: true });
    const r = moveMergedIdeas(dir);
    expect(r).toEqual({ moved: [], skippedDirty: ['dirty'], skippedClaimed: ['foo'] });
    expect(existsSync(join(dir, 'ideas/brainstorm/foo.md'))).toBe(true);
    expect(existsSync(join(dir, 'ideas/done/foo.md'))).toBe(false);
  });
});
