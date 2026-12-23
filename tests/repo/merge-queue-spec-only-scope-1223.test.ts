import { describe, expect, it } from 'vitest';
import { repoTestSelection } from '../../tools/ci/merge-queue-repo-guard';
import { specReaderTestsOnDisk } from '../../tools/ci/merge-queue-repo-tests';

// mq-row-time-cut-1223: a tests/e2e spec edit made the merge run the whole tests/repo project (920-951 s per row, measured 2026-12-23).
describe('merge:queue selection for e2e spec edits', () => {
  it('a spec-only diff selects a file list, not the whole project, and includes the spec guards', () => {
    const sel = repoTestSelection(['tests/e2e/ambient-overlays-stages.spec.ts', 'ideas/done/x.md']);
    expect(sel).toBeDefined();
    expect(sel).toContain('tests/repo/e2e-raw-waits.test.ts');
    expect(sel).toContain('tests/repo/touched-specs.test.ts');
    expect((sel ?? []).length).toBeLessThan(900);
  });
  it('spec readers are only picked for spec paths', () => {
    expect(specReaderTestsOnDisk(['docs/a.md'])).toEqual([]);
    expect(specReaderTestsOnDisk(['tests/e2e/a.spec.ts']).length).toBeGreaterThan(5);
  });
  it('helpers, setup and non-repo unit dirs still run the whole project', () => {
    for (const p of ['tests/e2e/support/a.ts', 'tests/e2e/helpers/a.ts', 'tests/setup/a.ts', 'tests/sim/a.test.ts'])
      expect(repoTestSelection([p, 'tests/e2e/a.spec.ts'])).toBeUndefined();
  });
});
