import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FALLBACK_LABEL, formatBuilderResult, parseBuilderResult, resolveGateLabel } from '../../tools/ci/builder-result';
import { briefSkeleton } from '../../tools/ci/pool-launch';

describe('builder result file', () => {
  it('round-trips five lines', () => {
    const t = formatBuilderResult({ sha: 'abc', gate: 'gate:commit', exit: 0, e2e: '', followups: [], clean: true });
    expect(t.trimEnd().split('\n')).toHaveLength(5);
    expect(parseBuilderResult(t)).toEqual({ sha: 'abc', gate: 'gate:commit | exit 0', e2e: 'none', followups: 'none', 'worktree clean': 'yes' });
  });
  it('a fallback log forces the fallback label; unknown labels are refused', () => {
    const log = 'NOT a full gate:commit: cpu-fallback ran only 3 targeted test files';
    expect(resolveGateLabel('gate:commit', log)).toBe(FALLBACK_LABEL);
    expect(resolveGateLabel('gate:commit', 'gate:commit: pass in 9 s')).toBe('gate:commit');
    expect(resolveGateLabel('gate:commit full', '')).toBeNull();
  });
  it('a skip records its reason and differs from the fallback label', () => {
    expect(resolveGateLabel('skipped', '', 'docs-only diff')).toBe('skipped (docs-only diff)');
    expect(resolveGateLabel('skipped', '')).toBe('skipped (reason not given)');
    expect(resolveGateLabel('skipped', '', 'x')).not.toBe(FALLBACK_LABEL);
    expect(resolveGateLabel('skipped', 'NOT a full gate:commit', 'x')).toBe(FALLBACK_LABEL);
  });
  it('rejects malformed text', () => {
    expect(parseBuilderResult('sha: x\n')).toBeNull();
  });
  it('the builder brief and agent procedure require it', () => {
    expect(readFileSync('.claude/agents/wp-implementer.md', 'utf8')).toContain('tools/ci/builder-result.ts');
    const brief = briefSkeleton({ slug: 's', brief: { slug: 's', files: [], shared: [], sim: false }, simNo: true } as never, '/w');
    expect(brief).toContain('builder-result.txt');
  });
});
