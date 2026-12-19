import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { briefSkeleton, checkArgs, TRAILER } from '../../tools/ci/pool-launch';
import { parseArgs } from '../../tools/ci/pool-check';

describe('pool-launch', () => {
  it('checkArgs appends --claim exactly once', () => {
    expect(checkArgs(['a', '--files', 'x'])).toEqual(['a', '--files', 'x', '--claim']);
    expect(checkArgs(['a', '--claim'])).toEqual(['a', '--claim']);
  });
  it('brief skeleton names slug, files, worktree and trailer', () => {
    const p = parseArgs(['my-slug', '--files', 'a.ts,b.ts', '--sim', 'no']);
    if (!p) throw new Error('parse');
    const t = briefSkeleton(p, '/w/my-slug');
    expect(t).toContain('Brief: my-slug');
    expect(t).toContain('Files: a.ts, b.ts');
    expect(t).toContain('Sim: no');
    expect(t).toContain('/w/my-slug');
    expect(t).toContain(TRAILER);
    expect(t).toContain('--failing-first');
    expect(t).toContain('--e2e-result');
  });
  it('brief acceptance says gate:fast per merge and names the risk-row rule', () => {
    const p = parseArgs(['my-slug', '--files', 'a.ts', '--sim', 'no']);
    if (!p) throw new Error('parse');
    const t = briefSkeleton(p, '/w/my-slug');
    expect(t).toContain('`pnpm gate:fast` per merge');
    expect(t).toContain('docs/OPTIMISTIC-CI.md#cadence');
    expect(t).toContain('Risk rows');
    expect(t).toContain('full `gate:commit`');
  });
  it('brief names the repo guard tests and the no-email rule', () => {
    const p = parseArgs(['my-slug', '--files', 'a.ts', '--sim', 'no']);
    if (!p) throw new Error('parse');
    const t = briefSkeleton(p, '/w/my-slug');
    expect(t).toContain('vitest run --root . tests/repo');
    expect(t).toContain('tests/repo/no-host-literals');
    expect(t).toContain('tests/repo/repo-map');
    expect(t).toContain('tests/repo/no-team-block-alias');
    expect(t).toContain('never write an email address');
  });
  it('brief tells builders to commit the idea move in the same commit as code and tests', () => {
    const p = parseArgs(['my-slug', '--files', 'a.ts', '--sim', 'no']);
    if (!p) throw new Error('parse');
    expect(briefSkeleton(p, '/w/my-slug')).toContain('to ideas/done/ (status: done) in the SAME commit as the code and tests');
  });
  it('script file exists', () => {
    expect(existsSync('tools/ci/pool-launch.ts')).toBe(true);
  });
});
