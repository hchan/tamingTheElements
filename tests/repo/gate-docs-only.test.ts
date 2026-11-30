import { describe, expect, it } from 'vitest';
import { DOCS_ONLY_TESTS, isDocsOnly, wantsDocsOnlyPath } from '../../tools/ci/gate-docs-only';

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

describe('wantsDocsOnlyPath', () => {
  it('only applies to gate-fast commands', () => {
    expect(wantsDocsOnlyPath(['tsx', 'tools/ci/gate.ts', 'commit'], process.cwd())).toBe(false);
  });
});
