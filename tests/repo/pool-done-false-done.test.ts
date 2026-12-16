import { describe, expect, it } from 'vitest';
import { branchIsFalseDone, type Git } from '../../tools/ci/pool-done';

const OPEN = '---\nstatus: idea\n---\n# x\n';

/** Fake git: main has the slug open in brainstorm; `subjects` are the branch-only commits, `onMain` the subjects main has. */
function fake(o: { files: string[]; subjects: string[]; onMain: string[]; open?: boolean }): Git {
  return (args) => {
    const a = args.join(' ');
    if (a.startsWith('cat-file --batch')) return o.open === false ? 'x missing\ny missing\n' : `${'a'.repeat(40)} blob ${String(OPEN.length)}\n${OPEN}\n`;
    if (a.startsWith('cat-file -e')) throw new Error('missing');
    if (a.startsWith('diff --name-only')) return `${o.files.join('\n')}\n`;
    if (a.startsWith('log --format=%s main..')) return `${o.subjects.join('\n')}\n`;
    if (a.startsWith('log --format=%s -3000 main')) return `${o.onMain.join('\n')}\n`;
    throw new Error(`unexpected git ${a}`);
  };
}

describe('branchIsFalseDone', () => {
  it('(a) a branch whose commit subject already exists on main is a duplicate, not done work', () => {
    const git = fake({ files: ['imgWorkArea/rigs/x.json', 'ideas/done/hero.md'], subjects: ['Squarer silhouette (hero)'], onMain: ['Squarer silhouette (hero)', 'other'] });
    expect(branchIsFalseDone('hero', 'b', git)).toBe(true);
  });
  it('(a) control: a subject not on main still counts as done', () => {
    const git = fake({ files: ['src/x.ts', 'ideas/done/hero.md'], subjects: ['New work (hero)'], onMain: ['other'] });
    expect(branchIsFalseDone('hero', 'b', git)).toBe(false);
  });
  it('(b) a bulk ideas sweep that also touches CHANGELOG/tests is false while the idea is open on main', () => {
    const files = ['CHANGELOG.md', 'tests/e2e/a.spec.ts', 'ideas/done/mvc.md', ...Array.from({ length: 40 }, (_, i) => `ideas/done/o${String(i)}.md`)];
    const git = fake({ files, subjects: ['Sweep merged ideas (pool-check-stale-brainstorm-sweep)'], onMain: ['other'] });
    expect(branchIsFalseDone('mvc', 'b', git)).toBe(true);
  });
  it('(b) control: one idea move plus real work is still done', () => {
    const git = fake({ files: ['src/x.ts', 'ideas/done/mvc.md'], subjects: ['Work (mvc)'], onMain: [] });
    expect(branchIsFalseDone('mvc', 'b', git)).toBe(false);
  });
});

describe('branchIsFalseDone: idea open only in ideas/in-progress on main', () => {
  const git: Git = (args) => {
    const a = args.join(' ');
    if (a.startsWith('cat-file --batch')) return `x missing\n${'a'.repeat(40)} blob ${String(OPEN.length)}\n${OPEN}\n`;
    if (a.startsWith('cat-file -e')) throw new Error('missing');
    if (a.startsWith('diff --name-only')) return 'src/x.ts\nideas/done/hero.md\n';
    if (a.startsWith('log --format=%s main..')) return 'Squarer silhouette (hero)\n';
    if (a.startsWith('log --format=%s -3000 main')) return 'Squarer silhouette (hero)\n';
    throw new Error(`unexpected git ${a}`);
  };
  it('a branch duplicating main is still false-done', () => {
    expect(branchIsFalseDone('hero', 'b', git)).toBe(true);
  });
});
