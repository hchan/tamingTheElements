import { describe, expect, it } from 'vitest';
import { buildCheckCommand } from '../../tools/ci/check-pc';
import { scanTests } from '../../tools/ci/check-pc-scan-tests';

const MISSED = ['frame-hook-shutdown', 'ui-class-css-rule', 'test-file-size', 'no-orphan-game-modules', 'game-ui-import-alias', 'src-idea-paths'];

describe('check:pc runs the repo tests that scan the source tree', () => {
  it('a src change runs every scanner that vitest related cannot reach', () => {
    const c = buildCheckCommand(['src/game/scenes/board-art.ts'], () => true);
    for (const t of MISSED) expect(c, t).toContain(`tests/repo/${t}.test.ts`);
    expect(c).toContain('vitest run --project repo');
  });

  it('a moved idea file counts although its old path is gone', () => {
    expect(buildCheckCommand(['ideas/brainstorm/x.md'], () => false)).toContain('tests/repo/src-idea-paths.test.ts');
  });

  it('an e2e spec change runs the e2e rules, a src change does not', () => {
    const c = buildCheckCommand(['tests/e2e/tour-map-regions.spec.ts'], () => true);
    for (const t of ['e2e-raw-waits', 'e2e-page-errors']) expect(c, t).toContain(`tests/repo/${t}.test.ts`);
    expect(scanTests(['src/game/scenes/board-art.ts'])).not.toContain('tests/repo/e2e-raw-waits.test.ts');
  });

  it('a tools-only or docs-only change adds none', () => {
    expect(scanTests(['tools/ci/gate.ts', 'README.md'])).toEqual([]);
  });
});
