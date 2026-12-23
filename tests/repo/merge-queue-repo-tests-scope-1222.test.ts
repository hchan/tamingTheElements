import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { repoTestSelection } from '../../tools/ci/merge-queue-repo-guard';
import { dataTreeOf, treeReaderTests } from '../../tools/ci/merge-queue-repo-tests';

/** mq-repo-tests-scope-ideas-docs-1222: ideas/docs/.claude changes ran the whole tests/repo project (811-827 s per merge, measured 2026-12-22). */
const total = readdirSync('tests/repo').filter((f) => f.endsWith('.test.ts')).length;
const REDS = [
  'tests/repo/src-idea-paths.test.ts', 'tests/repo/known-red-ideas-exist.test.ts', 'tests/repo/done-ideas-no-open-slice.test.ts',
  'tests/repo/e2e-raw-waits.test.ts', 'tests/repo/no-low-test-timeouts.test.ts', 'tests/repo/test-timeout-floor.test.ts',
];

describe('ideas/docs/.claude merges select their tree readers instead of the whole repo project', () => {
  it('an idea move, a doc edit and a test edit each select every 2026-12-17/22 red test', () => {
    for (const changed of [['ideas/brainstorm/x.md', 'ideas/done/x.md'], ['docs/TESTING.md'], ['.claude/rules/wait-loops.md']]) {
      const sel = repoTestSelection(changed) ?? [];
      for (const t of REDS) expect(sel, `${String(changed[0])} selects ${t}`).toContain(t);
    }
    for (const t of REDS) expect(repoTestSelection([t]) ?? [], `an edit of ${t} selects it`).toContain(t);
  });
  it('an ideas-only change selects far fewer tests than the whole project', () => {
    const sel = repoTestSelection(['ideas/brainstorm/x.md', 'ideas/done/y.md']) ?? [];
    expect(sel.length).toBeGreaterThan(20);
    expect(sel.length).toBeLessThan(total / 3);
  });
  it('is data-driven: a new test reading the ideas tree is picked up, one reading only src is not', () => {
    const tests = new Map([
      ['tests/repo/zz-new.test.ts', "readdirSync('ideas/done')"],
      ['tests/repo/zz-src.test.ts', "readdirSync('src/game')"],
    ]);
    expect(treeReaderTests(['ideas/a.md'], tests)).toContain('tests/repo/zz-new.test.ts');
    expect(treeReaderTests(['ideas/a.md'], tests)).not.toContain('tests/repo/zz-src.test.ts');
    expect(treeReaderTests(['src/a.ts'], tests)).toEqual([]);
    expect(dataTreeOf('.claude/hooks/x.sh')).toBe('.claude');
  });
  it('config, selector, setup and a throwing selection still run the whole project', () => {
    for (const p of ['package.json', 'tests/setup/a.ts', 'tools/ci/merge-queue-repo-tests.ts']) expect(repoTestSelection([p, 'ideas/a.md'])).toBeUndefined();
    expect(repoTestSelection(['ideas/a.md'], () => { throw new Error('x'); })).toBeUndefined();
  });
});
