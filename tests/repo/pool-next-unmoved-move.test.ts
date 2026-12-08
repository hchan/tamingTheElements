import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { moveMergedIdeas } from '../../tools/ci/idea-move-stale';

let dir = '';
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ''; });

const git = (...a: string[]): string =>
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' });

function fixture(): void {
  dir = mkdtempSync(join(tmpdir(), 'idea-move-stale-'));
  git('init', '-q', '-b', 'main');
  mkdirSync(join(dir, 'ideas/brainstorm'), { recursive: true });
  mkdirSync(join(dir, 'ideas/done'), { recursive: true });
  for (const s of ['foo', 'bar', 'dirty']) writeFileSync(join(dir, `ideas/brainstorm/${s}.md`), `---\nstatus: idea\nadded: 2026-12-01\nsim: no\nsize: S\n---\n\n# ${s}\n`);
  writeFileSync(join(dir, 'ideas/done/.keep'), '');
  git('add', '-A');
  git('commit', '-q', '-m', 'seed');
  git('commit', '-q', '--allow-empty', '-m', 'Merge foo (foo)');
  git('commit', '-q', '--allow-empty', '-m', 'Merge dirty (dirty)');
  writeFileSync(join(dir, 'ideas/brainstorm/dirty.md'), 'local edit\n');
}

describe('moveMergedIdeas', () => {
  it('moves a merged idea to done with status: done, skips unmerged and dirty ones, and is idempotent', () => {
    fixture();
    const r = moveMergedIdeas(dir);
    expect(r).toEqual({ moved: ['foo'], skippedDirty: ['dirty'] });
    expect(existsSync(join(dir, 'ideas/brainstorm/foo.md'))).toBe(false);
    expect(readFileSync(join(dir, 'ideas/done/foo.md'), 'utf8')).toContain('status: done');
    expect(existsSync(join(dir, 'ideas/brainstorm/bar.md'))).toBe(true);
    expect(existsSync(join(dir, 'ideas/brainstorm/dirty.md'))).toBe(true);
    expect(moveMergedIdeas(dir)).toEqual({ moved: [], skippedDirty: ['dirty'] });
  });
});
