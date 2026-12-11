import { describe, expect, it } from 'vitest';
import { importantFiles, loadInputs } from '../../tools/ci/e2e-nightly-set';
import { fullRunCalls, go, out, pushes, useHarness, MERGED, WIDE } from './nightly-fix-harness';

const important = (): string[] => importantFiles(loadInputs()).map((f) => `tests/e2e/${f}`);

describe('nightly-fix confirming run covers the important set (nightly-fix-important-set)', () => {
  useHarness();

  it('submits exactly the important spec files after --full --pc-detach', () => {
    go({ mergedNames: WIDE });
    const [submit] = fullRunCalls();
    expect(submit).toContain('run --full --pc-detach');
    const [head, files] = (submit ?? '').split(' -- ');
    expect(head).toContain('run --full --pc-detach');
    expect((files ?? '').split(' ')).toEqual(important());
  });
  it('TTE_NIGHTLY_FIX_FULL=1 runs the whole suite: no file list', () => {
    go({ mergedNames: WIDE, env: { TTE_NIGHTLY_FIX_FULL: '1' } });
    const [submit] = fullRunCalls();
    expect(submit).toMatch(/run --full --pc-detach$/);
    expect(submit).not.toContain(' -- ');
    expect(submit).not.toContain('.spec.ts');
    expect(submit).toMatch(/--full --pc-detach$/);
  });
  it('the PASS line names the important set', () => {
    go({ mergedNames: WIDE });
    expect(out).toContain(`collateral run (important set (${String(important().length)} files)) has no new reds`);
    expect(pushes()).toEqual([`git push origin ${MERGED}:main`]);
  });
  it('the PASS line names the full suite on the override', () => {
    go({ mergedNames: WIDE, env: { TTE_NIGHTLY_FIX_FULL: '1' } });
    expect(out).toContain('collateral run (full suite) has no new reds');
  });
});
