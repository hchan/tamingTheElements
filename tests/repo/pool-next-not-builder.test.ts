import { describe, expect, it } from 'vitest';
import { isClaudeOnly, notBuilderReason, partitionNext, hiddenLine } from '../../tools/ci/pool-check-next';
import { nextOutput } from '../../tools/ci/pool-check';

const claudeIdea = '---\nstatus: idea\n---\n# hook\n\nThe Stop hook `.claude/hooks/stop-agent-pool.sh` undercounts.\n';
const claudeFilesIdea = '---\nstatus: idea\nfiles: .claude/hooks/a.sh, .claude/rules/b.md\n---\n# x\n';
const mixedIdea = '---\nstatus: idea\n---\n# x\n\nFiles: `.claude/hooks/a.sh`, `tools/ci/pool-check.ts`.\n';
const normalIdea = '---\nstatus: idea\n---\n# x\n\nFiles: `tools/ci/pool-check.ts`.\n';
const cands = [
  { slug: 'art-one', cls: 'small' as const, kind: 'art' as const, sim: 'no' as const },
  { slug: 'hook-one', cls: 'small' as const, kind: 'none' as const, sim: 'no' as const },
  { slug: 'normal-one', cls: 'small' as const, kind: 'none' as const, sim: 'no' as const },
];
const texts: Record<string, string> = { 'art-one': normalIdea, 'hook-one': claudeIdea, 'normal-one': normalIdea };
const claudeOnly = (s: string): boolean => isClaudeOnly(texts[s] ?? '');

describe('pool:check --next not-builder', () => {
  it('detects .claude-only ideas from a files line or body paths', () => {
    expect(isClaudeOnly(claudeIdea)).toBe(true);
    expect(isClaudeOnly(claudeFilesIdea)).toBe(true);
    expect(isClaudeOnly(mixedIdea)).toBe(false);
    expect(isClaudeOnly(normalIdea)).toBe(false);
  });
  it('reasons: kind first, then .claude, else undefined', () => {
    expect(notBuilderReason('owner', normalIdea)).toBe('kind=owner');
    expect(notBuilderReason('none', claudeIdea)).toBe('files only under .claude/');
    expect(notBuilderReason('none', normalIdea)).toBeUndefined();
  });
  it('default --next shows only the normal idea', () => {
    const p = partitionNext(cands, () => false, false, undefined, undefined, false, undefined, claudeOnly);
    expect(p.shown.map((c) => c.slug)).toEqual(['normal-one']);
    expect(hiddenLine(p.hidden)).toBe('hidden 2: 1 art, 1 claude-only');
  });
  it('--all lists them as not-builder, never as candidate, builders first', () => {
    const p = partitionNext(cands, () => false, false, undefined, undefined, true, undefined, claudeOnly);
    expect(nextOutput(undefined, p.shown)).toBe([
      'candidate normal-one [small] kind=none sim=no',
      'not-builder art-one (kind=art) [small] kind=art sim=no',
      'not-builder hook-one (files only under .claude/) [small] kind=none sim=no',
    ].join('\n'));
  });
});
