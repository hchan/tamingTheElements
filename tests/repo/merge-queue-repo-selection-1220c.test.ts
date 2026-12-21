import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PIN_TESTS } from '../../tools/ci/gate-fast';
import { repoTestSelection, repoTestsStep } from '../../tools/ci/merge-queue-repo-guard';

describe('merge:queue runs only the repo tests affected by the merged diff (coordinator-efficiency-1220c item 1)', () => {
  it('a docs/tools diff selects a file list: the pin tests plus the tests that mention a changed path', () => {
    const sel = repoTestSelection(['docs/TESTING.md'], () => ['tests/repo/x.test.ts']);
    expect(sel).toBeDefined();
    expect(sel).toContain('tests/repo/x.test.ts');
    for (const p of PIN_TESTS) expect(sel).toContain(p);
    const step = repoTestsStep('o.json', sel);
    expect(step).toContain('--passWithNoTests');
    expect(step.slice(step.indexOf('--outputFile=o.json') + 1)).toEqual(sel);
  });
  it('falls back to the whole project for selector, vitest config, package.json and lockfile changes, or a failing selection', () => {
    for (const p of ['tools/ci/gate-fast.ts', 'tools/ci/merge-queue-repo-tests.ts', 'tools/ci/merge-queue-repo-guard.ts', 'vitest.config.ts', 'package.json', 'pnpm-lock.yaml'])
      expect(repoTestSelection([p], () => [])).toBeUndefined();
    expect(repoTestSelection(['docs/a.md'], () => { throw new Error('boom'); })).toBeUndefined();
    expect(repoTestsStep('o.json')).toEqual(['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', '--reporter=json', '--outputFile=o.json']);
  });
  it('merge-queue.ts passes the selection to the guard', () => {
    expect(readFileSync('tools/ci/merge-queue.ts', 'utf8')).toMatch(/repoTestsGuard\([^\n]*repoTestSelection\(changed\)\)/);
  });
});
