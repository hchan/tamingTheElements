import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { NO_LAPTOP_GATES_FLAG, noLaptopGatesOn, postMergeMode } from '../../tools/ci/merge-queue-pure';
import { parseArgs } from '../../tools/ci/pool-check';
import { briefSkeleton } from '../../tools/ci/pool-launch';

const base = { flagOn: true, frozen: false, fix: false, changed: ['src/ui/menu.ts'] };

describe('no-laptop-gates switch', () => {
  it('is read from .claude/no-laptop-gates.on', () => {
    const d = mkdtempSync(join(tmpdir(), 'tte-nlg-'));
    expect(noLaptopGatesOn(d)).toBe(false);
    mkdirSync(join(d, '.claude'));
    writeFileSync(join(d, NO_LAPTOP_GATES_FLAG), '');
    expect(noLaptopGatesOn(d)).toBe(true);
  });
  it('switch on skips the check; off keeps the cheap check or gate:fast', () => {
    expect(postMergeMode({ ...base, noLaptopGates: true }).mode).toBe('skip');
    expect(postMergeMode({ ...base, flagOn: false, noLaptopGates: true }).mode).toBe('skip');
    expect(postMergeMode({ ...base, changed: ['src/core/sim.ts'], noLaptopGates: true }).mode).toBe('skip');
    expect(postMergeMode({ ...base, noLaptopGates: false }).mode).toBe('optimistic');
    expect(postMergeMode({ ...base, flagOn: false }).mode).toBe('full');
  });
  it('merge-queue keeps the conflict-marker scan before the mode choice, the deleted-tests refusal, and runs only the typecheck in skip mode', () => {
    const src = readFileSync('tools/ci/merge-queue.ts', 'utf8');
    expect(src.indexOf("'^(<<<<<<<|>>>>>>>) '")).toBeLessThan(src.indexOf('postMergeMode({'));
    expect(src).toContain('postMergeSteps(plan.mode');
    expect(src).toContain('deletedTestsMessage');
  });
  it('brief tells builders to skip gates only with the switch on', () => {
    const p = parseArgs(['s', '--files', 'a.ts', '--sim', 'no']);
    if (!p) throw new Error('parse');
    expect(briefSkeleton(p, '/w/s', true)).toContain('Do NOT run gate:fast');
    expect(briefSkeleton(p, '/w/s')).not.toContain('Do NOT run gate:fast');
    expect(briefSkeleton(p, '/w/s')).toContain('depcruise');
  });
});
