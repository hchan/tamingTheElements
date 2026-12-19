import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scratchDir } from './helpers/scratch-root';
import { NO_LAPTOP_GATES_FLAG, noLaptopGatesOn, postMergeMode, postMergeSteps } from '../../tools/ci/merge-queue-pure';
import { parseArgs } from '../../tools/ci/pool-check';
import { briefSkeleton } from '../../tools/ci/pool-launch';

const base = { flagOn: true, frozen: false, fix: false, changed: ['src/ui/menu.ts'] };

describe('no-laptop-gates switch', () => {
  it('is read from .claude/no-laptop-gates.on', () => {
    const d = scratchDir('tte-nlg-');
    try {
    expect(noLaptopGatesOn(d)).toBe(false);
    mkdirSync(join(d, '.claude'));
    writeFileSync(join(d, NO_LAPTOP_GATES_FLAG), '');
    expect(noLaptopGatesOn(d)).toBe(true);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
  it('switch on skips the check; off keeps the cheap check or gate:fast', () => {
    expect(postMergeMode({ ...base, noLaptopGates: true }).mode).toBe('skip');
    expect(postMergeMode({ ...base, flagOn: false, noLaptopGates: true }).mode).toBe('skip');
    expect(postMergeMode({ ...base, changed: ['src/core/sim.ts'], noLaptopGates: true }).mode).toBe('skip');
    expect(postMergeMode({ ...base, noLaptopGates: false }).mode).toBe('optimistic');
    expect(postMergeMode({ ...base, flagOn: false }).mode).toBe('full');
  });
  it('merge-queue keeps the conflict-marker scan before the mode choice, the deleted-tests refusal, and runs the typecheck (plus metadata ratchets) in skip mode', () => {
    const src = readFileSync('tools/ci/merge-queue.ts', 'utf8');
    expect(src.indexOf("'^(<<<<<<<|>>>>>>>) '")).toBeLessThan(src.indexOf('postMergeMode({'));
    expect(src).toContain('postMergeSteps(plan.mode');
    expect(src).toContain('deletedTestsMessage');
  });
  it('skip mode: an ideas/ diff adds a repo vitest step naming ideas-queue and e2e-idea-paths; no ratchet match is typecheck plus eslint', () => {
    const v = postMergeSteps('skip', ['ideas/done/x.md'], () => true).find((c) => c.includes('vitest'));
    expect(v).toContain('tests/repo/ideas-queue.test.ts');
    expect(v).toContain('tests/repo/e2e-idea-paths.test.ts');
    expect(postMergeSteps('skip', ['tools/ci/x.ts'], () => true)).toEqual([['pnpm', 'typecheck'], ['pnpm', 'exec', 'eslint', 'tools/ci/x.ts']]);
  });
  it('brief tells builders to skip gates only with the switch on', () => {
    const p = parseArgs(['s', '--files', 'a.ts', '--sim', 'no']);
    if (!p) throw new Error('parse');
    expect(briefSkeleton(p, '/w/s', true)).toContain('Do NOT run gate:fast');
    expect(briefSkeleton(p, '/w/s')).not.toContain('Do NOT run gate:fast');
    expect(briefSkeleton(p, '/w/s')).toContain('depcruise');
  });
});
