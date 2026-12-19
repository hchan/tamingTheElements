import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { mergedSlugs, moveMergedIdeas } from '../../tools/ci/idea-move-stale';

let dir = '';
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ''; });

const git = (...a: string[]): string =>
  execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8', timeout: 60_000 });

function mergeCommit(subject: string): void {
  const b = `b${Math.random().toString(36).slice(2)}`;
  git('checkout', '-q', '-b', b);
  git('commit', '-q', '--allow-empty', '-m', `work ${b}`);
  git('checkout', '-q', 'main');
  const f = join(dir, '.git', 'msg.txt');
  writeFileSync(f, `${subject}\n`);
  git('merge', '-q', '--no-ff', '-F', f, b);
}

const idea = (body: string): string => `---\nstatus: in-progress\nadded: 2026-12-01\nsim: no\nsize: S\n---\n\n# t\n${body}\n`;

describe('idea-move-stale: in-progress and free-text merge subjects', () => {
  it('mergedSlugs accepts free text, <slug>-wp, and never maps a slice id to its parent', () => {
    expect([...mergedSlugs(['Merge some words (foo)', 'Merge x (bar-wp)', 'Merge y (baz-b)', 'not a merge (qux)'])].sort()).toEqual(['bar', 'bar-wp', 'baz-b', 'foo']);
  });

  it('moves a merged in-progress idea, keeps open-slice, owed, slice-only and dirty ones, and is idempotent', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'idea-move-stale-ip-'));
    git('init', '-q', '-b', 'main');
    mkdirSync(join(dir, 'ideas/in-progress'), { recursive: true });
    mkdirSync(join(dir, 'ideas/done'), { recursive: true });
    const bodies: Record<string, string> = {
      foo: '', open: '\n- OPEN slice: later', owed: '\n## Owed\nstuff', owedline: '\nOwed: stuff', owedbullet: '\n- Owed: stuff',sliced: '', dirty: '',
    };
    for (const [s, b] of Object.entries(bodies)) writeFileSync(join(dir, `ideas/in-progress/${s}.md`), idea(b));
    writeFileSync(join(dir, 'ideas/done/.keep'), '');
    git('add', '-A');
    git('commit', '-q', '-m', 'seed');
    for (const s of ['foo', 'open', 'owed', 'owedline', 'owedbullet', 'dirty']) mergeCommit(`Merge some words (${s})`);
    mergeCommit('Merge slice work (sliced-b)');
    writeFileSync(join(dir, 'ideas/in-progress/dirty.md'), 'local edit\n');
    expect(moveMergedIdeas(dir)).toEqual({ moved: ['foo'], skippedDirty: ['dirty'], skippedClaimed: [] });
    expect(readFileSync(join(dir, 'ideas/done/foo.md'), 'utf8')).toContain('status: done');
    expect(existsSync(join(dir, 'ideas/in-progress/foo.md'))).toBe(false);
    for (const s of ['open', 'owed', 'owedline', 'owedbullet', 'sliced', 'dirty']) expect(existsSync(join(dir, `ideas/in-progress/${s}.md`))).toBe(true);
    expect(moveMergedIdeas(dir)).toEqual({ moved: [], skippedDirty: ['dirty'], skippedClaimed: [] });
  });
});
