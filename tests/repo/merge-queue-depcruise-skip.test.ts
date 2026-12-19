import { describe, expect, it } from 'vitest';
import { cheapCheckSteps, depcruiseNeeded } from '../../tools/ci/merge-queue-pure';

const DEP = 'pnpm depcruise';
const has = (changed: string[]): boolean => cheapCheckSteps(changed, () => true).some((s) => s.join(' ') === DEP);

describe('merge:queue depcruise skip for non-code diffs', () => {
  it('skips for docs, ideas, markdown and assets only', () => {
    for (const l of [['docs/A.md', 'ideas/brainstorm/x.md'], ['public/a.png', 'README.md'], ['tools/ci/notes.md']]) {
      expect(depcruiseNeeded(l)).toBe(false);
      expect(has(l)).toBe(false);
    }
  });
  it('runs for src, tools, tests code and config', () => {
    for (const l of [['src/core/a.ts'], ['tools/ci/x.ts'], ['tests/repo/a.test.ts'], ['package.json'], ['tsconfig.base.json'], ['.dependency-cruiser.cjs'], ['docs/a.md', 'src/ui/b.tsx']]) {
      expect(depcruiseNeeded(l)).toBe(true);
      expect(has(l)).toBe(true);
    }
  });
  it('keeps typecheck first', () => {
    expect(cheapCheckSteps(['docs/a.md'], () => true)[0]).toEqual(['pnpm', 'typecheck']);
  });
});
