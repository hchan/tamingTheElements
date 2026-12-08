import { describe, expect, it } from 'vitest';
import { classLabel, type RedClass } from '../../tools/ci/pc-gate-fallbacks';

const c = (verdict: RedClass['verdict']): RedClass => ({ verdict, specs: ['tests/repo/a.test.ts'] });

describe('classLabel', () => {
  it('labels flaky as passing alone', () => {
    expect(classLabel(c('flaky'))).toBe('class=flaky (passes alone)');
  });
  it('labels real as failing alone, never flaky', () => {
    const s = classLabel(c('real'));
    expect(s).toBe('class=real (fails alone)');
    expect(s).not.toContain('passes alone');
  });
  it('labels unknown as rerun not possible', () => {
    expect(classLabel(c('unknown'))).toBe('class=unknown (rerun not possible)');
  });
});
