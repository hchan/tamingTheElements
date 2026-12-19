import { describe, expect, it } from 'vitest';
import { E2E_SCAN_TESTS, postMergeSteps } from '../../tools/ci/merge-queue-pure';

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
  it('other paths stay typecheck plus eslint (no extra laptop load)', () => {
    expect(postMergeSteps('skip', ['src/a.ts', 'tools/ci/x.ts'], all)).toEqual([['pnpm', 'typecheck'], ['pnpm', 'exec', 'eslint', 'src/a.ts', 'tools/ci/x.ts']]);
  });
  it('a tests/e2e change adds the e2e scan guards after the typecheck (spec comments reached main red twice on 2026-12-16)', () => {
    const steps = postMergeSteps('skip', ['src/a.ts', 'tests/e2e/x.spec.ts'], all);
    expect(steps[0]).toEqual(['pnpm', 'typecheck']);
    expect(steps).toHaveLength(3);
    expect(steps[2]).toEqual(['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', ...E2E_SCAN_TESTS]);
  });
  it('a changed src test file adds depcruise before any ratchet step', () => {
    expect(postMergeSteps('skip', ['src/game/a.test.ts'], all)).toEqual([['pnpm', 'typecheck'], ['pnpm', 'depcruise'], ['pnpm', 'exec', 'eslint', 'src/game/a.test.ts']]);
  });
});
