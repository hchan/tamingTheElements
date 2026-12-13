import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DOCS_ONLY_TESTS, diffVsMergeBase, isDocsOnly, wantsDocsOnlyPath } from '../../tools/ci/gate-docs-only';

describe('isDocsOnly', () => {
  it('accepts ideas/ and markdown under docs/', () => {
    expect(isDocsOnly(['ideas/brainstorm/x.md', 'docs/REPO-MAP.md', 'docs/legacy/KNOWN-BUGS.md', 'CHANGELOG.md'])).toBe(true);
  });
  it('mutation check: one src, tests, tools, .claude or package.json file keeps the slot', () => {
    for (const p of ['src/core/sim.ts', 'tests/repo/a.test.ts', 'tools/ci/gate.ts', '.claude/rules/x.md', 'package.json', 'docs/img/a.png']) {
      expect(isDocsOnly(['ideas/brainstorm/x.md', 'docs/REPO-MAP.md', p]), p).toBe(false);
    }
  });
  it('an empty diff is not docs-only', () => {
    expect(isDocsOnly([])).toBe(false);
  });
  it('still runs the REPO-MAP and ideas link tests', () => {
    expect(DOCS_ONLY_TESTS).toContain('tests/repo/repo-map.test.ts');
    expect(DOCS_ONLY_TESTS).toContain('tests/repo/ideas-links.test.ts');
  });
});

describe('diffVsMergeBase untracked files', () => {
  it('counts an untracked .ts so a docs commit plus it is not docs-only', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'docs-only-'));
    const git = (...a: string[]): void => { execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { timeout: 60_000, cwd: dir, stdio: 'ignore' }); };
    try {
      git('init', '-q', '-b', 'main');
      git('commit', '-q', '--allow-empty', '-m', 'base');
      mkdirSync(join(dir, 'ideas'));
      writeFileSync(join(dir, 'ideas', 'a.md'), 'x');
      writeFileSync(join(dir, 'new.ts'), 'x');
      git('add', 'ideas/a.md');
      git('commit', '-q', '-m', 'docs');
      const changed = diffVsMergeBase(dir);
      expect(changed).toContain('new.ts');
      expect(isDocsOnly(changed ?? [])).toBe(false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('wantsDocsOnlyPath', () => {
  it('only applies to gate-fast commands', () => {
    expect(wantsDocsOnlyPath(['tsx', 'tools/ci/gate.ts', 'commit'], process.cwd())).toBe(false);
  });
});
