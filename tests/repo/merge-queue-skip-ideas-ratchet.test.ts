import { describe, expect, it } from 'vitest';
import { postMergeSteps } from '../../tools/ci/merge-queue-pure';

const all = () => true;
const vitestStep = (steps: string[][]) => steps.find((s) => s.includes('vitest'));

describe('no-laptop-gates (skip) mode still runs the ideas/docs metadata ratchets', () => {
  it('an ideas/ change adds the ideas-links and ideas-queue ratchets after the typecheck', () => {
    const steps = postMergeSteps('skip', ['ideas/done/x.md', 'src/a.ts'], all);
    expect(steps[0]).toEqual(['pnpm', 'typecheck']);
    const v = vitestStep(steps);
    expect(v).toContain('tests/repo/ideas-queue.test.ts');
    expect(v).toContain('tests/repo/ideas-links.test.ts');
  });
  it('a docs/REPO-MAP.md change adds the repo-map ratchet', () => {
    expect(vitestStep(postMergeSteps('skip', ['docs/REPO-MAP.md'], all))).toContain('tests/repo/repo-map.test.ts');
  });
  it('other paths stay typecheck only (no extra laptop load)', () => {
    expect(postMergeSteps('skip', ['src/a.ts', 'tests/e2e/x.spec.ts'], all)).toEqual([['pnpm', 'typecheck']]);
  });
});
