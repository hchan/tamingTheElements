import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { dropResolveRows, pruneReadyFile, staleResolveBranches, type PruneGit } from '../../tools/ci/coord-ready-notes';
import { coordDir, readyPruneText } from '../../tools/ci/coord-state';
import { resolveBrief } from '../../tools/ci/mq-runner-pure';
import { scratchGit } from './scratch-git-testkit';

mkdirSync(resolve('.scratch'), { recursive: true });
const root = realpathSync(mkdtempSync(join(resolve('.scratch'), 'ready-prune-')));
afterAll(() => { rmSync(root, { recursive: true, force: true }); });

const row = (b: string): string => resolveBrief(b, `Merge ${b}`, 4, '');
const OTHER = '- some-idea | size:S | files: | shared: | sim:no | probe:\n  note: UNVERIFIED repo tests: merge abc\n';
const fake = (over: Partial<PruneGit> = {}): PruneGit => ({ branches: () => ['main', 'a', 'b'], merged: () => ['main'], cherry: () => '+ 1234\n', ...over });

describe('stale resolve rows in ready.md', () => {
  it('real git: drops gone, merged and cherry-picked branches, keeps missing commits and other rows', () => {
    const repo = join(root, 'repo');
    mkdirSync(repo);
    const git = scratchGit(repo);
    const commit = (file: string): void => {
      writeFileSync(join(repo, file), `${file}\n`);
      git('add', '.');
      git('commit', '-q', '-m', file);
    };
    git('init', '-q', '-b', 'main');
    commit('init');
    git('branch', 'merged-one');
    git('checkout', '-q', '-b', 'team/picked');
    commit('picked');
    git('checkout', '-q', '-b', 'missing-one', 'main');
    commit('missing');
    git('checkout', '-q', 'main');
    commit('unrelated');
    git('cherry-pick', 'team/picked');
    const common = join(repo, '.git');
    mkdirSync(coordDir(common), { recursive: true });
    const file = join(coordDir(common), 'ready.md');
    writeFileSync(file, OTHER + row('gone-one') + row('merged-one') + row('team/picked') + row('missing-one'));

    expect(readyPruneText(common)).toBe('dropped 3 stale resolve row(s): 1 branch gone, 2 already on main');
    expect(readFileSync(file, 'utf8')).toBe(OTHER + row('missing-one'));
    expect(git('branch', '--list', 'merged-one', 'team/picked')).toContain('team/picked'); // no branch is deleted
    expect(readyPruneText(common)).toBe('');
  });

  it('keeps every row when git cannot answer', () => {
    for (const branches of [() => undefined, () => [], () => ['a']]) {
      expect(staleResolveBranches(row('a') + row('gone'), fake({ branches }), {}).drop.size).toBe(0);
    }
    expect(staleResolveBranches(row('a'), fake({ merged: () => undefined, cherry: () => undefined }), {}).drop.size).toBe(0);
  });

  it('caps cherry checks per run, rotating to the rows checked least recently', () => {
    const seen: string[] = [];
    const git = fake({ cherry: (b) => { seen.push(b); return '+ 1\n'; } });
    const text = row('a') + row('b');
    let t = 0;
    const limits = { cap: 1, now: () => ++t };
    const first = staleResolveBranches(text, git, {}, limits);
    staleResolveBranches(text, git, first.checked, limits);
    expect(seen).toEqual(['a', 'b']);
  });

  it('stops starting cherry checks once the time budget is spent', () => {
    let t = 0;
    const v = staleResolveBranches(row('a') + row('b'), fake({ cherry: () => { t += 100; return ''; } }), {}, { budgetMs: 50, now: () => t });
    expect(v.cherried).toBe(1);
    expect([...v.drop]).toEqual(['a']);
  });

  it('leaves a row whose note names another branch, a row without a note, and non-resolve rows', () => {
    const odd = `- resolve-x | size:S\n  note: rc 4 why; requeue branch gone ("s")\n- resolve-y | size:S\n${OTHER}`;
    expect(dropResolveRows(odd, new Set(['gone', 'x', 'y']))).toBe(odd);
    expect(staleResolveBranches(odd, fake(), {}).drop.size).toBe(0);
  });

  it('keeps a row appended while the prune runs', () => {
    const dir = join(root, 'append');
    mkdirSync(dir);
    const file = join(dir, 'ready.md');
    writeFileSync(file, row('gone'));
    pruneReadyFile(dir, fake(), (fn) => { writeFileSync(file, row('gone') + row('a')); return fn(); });
    expect(readFileSync(file, 'utf8')).toBe(row('a'));
  });
});
