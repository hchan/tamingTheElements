import { describe, expect, it } from 'vitest';
import { ancestorDirs, mentionedRepoTests } from '../../tools/ci/merge-queue-repo-tests';
import { cheapCheckSteps } from '../../tools/ci/merge-queue-pure';

const T = new Map<string, string>([
  ['tests/repo/dev-url-switches-doc.test.ts', "for (const abs of walkFiles(join(ROOT, 'src/game'), '.ts')) {}"],
  ['tests/repo/imports-pure.test.ts', "import { x } from '../../tools/ci/merge-queue-pure';\n// reads tools/ci/merge-queue-pure.ts"],
  ['tests/repo/unrelated.test.ts', "const a = 1; // mentions src/gameplay only in prose"],
]);

describe('merge queue selects the tests/repo tests that mention a changed path', () => {
  it('a src/game change picks the test that walks src/game, not unrelated ones', () => {
    expect(mentionedRepoTests(['src/game/platform/flags.ts'], T)).toEqual(['tests/repo/dev-url-switches-doc.test.ts']);
  });
  it('a changed tools file picks the tests naming its path with or without extension', () => {
    expect(mentionedRepoTests(['tools/ci/merge-queue-pure.ts'], T)).toEqual(['tests/repo/imports-pure.test.ts']);
  });
  it('a changed test selects itself; bare root names select nothing', () => {
    expect(mentionedRepoTests(['tests/repo/unrelated.test.ts'], T)).toEqual(['tests/repo/unrelated.test.ts']);
    expect(mentionedRepoTests(['a.ts'], T)).toEqual([]);
    expect(ancestorDirs('src/game/platform/flags.ts')).toEqual(['src/game/platform', 'src/game']);
  });
  it('the cheap check carries the dev-url doc test when a src/game file changes (refused at rc 7 on a red)', () => {
    const steps = cheapCheckSteps(['src/game/platform/flags.ts'], () => true);
    expect(steps.some((s) => s.includes('tests/repo/dev-url-switches-doc.test.ts'))).toBe(true);
  });
});
