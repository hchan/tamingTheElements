import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatBuilderResult, parseBuilderResult } from '../../tools/ci/builder-result';
import { briefSkeleton } from '../../tools/ci/pool-launch';

describe('builder result file', () => {
  it('round-trips five lines', () => {
    const t = formatBuilderResult({ sha: 'abc', gate: 'gate:commit full', exit: 0, e2e: '', followups: [], clean: true });
    expect(t.trimEnd().split('\n')).toHaveLength(5);
    expect(parseBuilderResult(t)).toEqual({ sha: 'abc', gate: 'gate:commit full | exit 0', e2e: 'none', followups: 'none', 'worktree clean': 'yes' });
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
