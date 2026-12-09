import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { planQuick, runQuick, type QuickStep } from '../../tools/ci/check-quick';

import { repoRoot as ROOT } from './helpers/repo-root';
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/check-quick-test-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

const steps: QuickStep[] = ['typecheck', 'depcruise', 'eslint'].map((name) => ({ name, cmd: 'stub', args: [] }));

describe('check:quick runner', () => {
  it('a failing step fails the overall exit and its file holds the real code', () => {
    const out = join(scratch, 'fail');
    const r = runQuick(steps, (s) => (s.name === 'depcruise' ? 7 : 0), out);
    expect(r.code).not.toBe(0);
    expect(readFileSync(join(out, 'exit-depcruise.txt'), 'utf8').trim()).toBe('7');
    expect(readFileSync(join(out, 'exit-typecheck.txt'), 'utf8').trim()).toBe('0');
    expect(r.summary).toBe('check:quick typecheck=0 depcruise=7 eslint=0');
  });

  it('all green gives exit 0', () => {
    const r = runQuick(steps, () => 0, join(scratch, 'ok'));
    expect(r.code).toBe(0);
    expect(r.summary).toBe('check:quick typecheck=0 depcruise=0 eslint=0');
  });
});

describe('check:quick planQuick', () => {
  const eslintArgs = (changed: string[]): string[] => planQuick(changed).find((s) => s.name === 'eslint')?.args ?? [];

  it('keeps the step names and order', () => {
    expect(planQuick([]).map((s) => s.name)).toEqual(['typecheck', 'depcruise', 'eslint']);
  });

  it('with no changed files lints nothing but still probes eslint', () => {
    expect(eslintArgs([])).toEqual(['pnpm', 'exec', 'eslint', '--version']);
  });

  it('sends existing lintable files to eslint', () => {
    const file = 'tools/ci/check-quick.ts';
    expect(eslintArgs([file])).toEqual(['pnpm', 'exec', 'eslint', file]);
  });

  it('leaves out missing files and non-lintable paths', () => {
    const file = 'tools/ci/check-quick.ts';
    const args = eslintArgs([file, 'README.md', 'tools/ci/does-not-exist.ts']);
    expect(args).toEqual(['pnpm', 'exec', 'eslint', file]);
    expect(eslintArgs(['README.md', 'tools/ci/does-not-exist.ts'])).toEqual(['pnpm', 'exec', 'eslint', '--version']);
  });
});
