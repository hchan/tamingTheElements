import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXIT_NEW_REPO_RED, rcEntry } from '../../tools/ci/mq-rc';
import { failedRepoTests, failingFiles, repoTestsGuard, repoRunCapMs, runTimedOut, FULL_RUN_CAP_MS, newRepoReds, repoTestsShouldRun, repoTestsStep } from '../../tools/ci/merge-queue-repo-guard';

const report = (results: object[]): string => JSON.stringify({ numTotalTestSuites: 1, testResults: results });

describe('merge:queue runs the tests/repo project after a merge that can break it', () => {
  it('should-run: only when the diff touches tests/, docs/, ideas/, tools/ci or a src test file', () => {
    for (const p of ['tests/repo/a.test.ts', 'docs/REPO-MAP.md', 'ideas/done/x.md', 'tools/ci/gate.ts', 'src/core/a.test.ts']) expect(repoTestsShouldRun([p])).toBe(true);
    for (const p of ['src/core/a.ts', 'public/assets/x.png', 'tools/assets/x.py', 'package.json']) expect(repoTestsShouldRun([p])).toBe(false);
    expect(repoTestsShouldRun([])).toBe(false);
  });
  it('parses failed tests from the vitest json report, relative to the root', () => {
    const out = report([
      { name: '/r/tests/repo/a.test.ts', status: 'failed', assertionResults: [{ status: 'passed', fullName: 'ok' }, { status: 'failed', fullName: 'a b' }] },
      { name: '/r/tests/repo/b.test.ts', status: 'failed', assertionResults: [] },
      { name: '/r/tests/repo/c.test.ts', status: 'passed', assertionResults: [{ status: 'passed', fullName: 'x' }] },
    ]);
    expect(failedRepoTests(out, '/r')).toEqual(['tests/repo/a.test.ts :: a b', 'tests/repo/b.test.ts :: <suite>']);
    expect(failedRepoTests('', '/r')).toBeUndefined();
    expect(failedRepoTests(report([]), '/r')).toEqual([]);
  });
  it('new reds are those failing after the merge but not on the baseline; an unreadable baseline blocks', () => {
    expect(newRepoReds(['a', 'b'], ['b', 'c'])).toEqual(['a']);
    expect(newRepoReds(['b'], ['b'])).toEqual([]);
    expect(newRepoReds(['a'], undefined)).toEqual(['a']);
  });
  it('rc 21 is registered and merge-queue.ts wires the guard, the reset and the exit; the doc names it', () => {
    expect(EXIT_NEW_REPO_RED).toBe(21);
    expect(rcEntry(21)?.name).toBe('EXIT_NEW_REPO_RED');
    expect(repoTestsStep('x.json')).toContain('--outputFile=x.json');
    const src = readFileSync('tools/ci/merge-queue.ts', 'utf8');
    expect(src).toMatch(/repoTestsShouldRun\(changed\)/);
    expect(src).toMatch(/resetIfOurs\(pre, mergeSha\)[\s\S]{0,300}EXIT_NEW_REPO_RED/);
    expect(readFileSync('docs/OPTIMISTIC-CI.md', 'utf8')).toMatch(/exit \*\*21\*\*/);
  });
  describe('repoTestsGuard compares like for like (stubbed runners)', () => {
    const outFile = (step: string[]): string => (step.find((a) => a.startsWith('--outputFile=')) as string).slice('--outputFile='.length);
    const red = (root: string, ids: string[]): string => report(ids.map((id) => ({ name: `${root}/tests/repo/${id}.test.ts`, status: 'failed', assertionResults: [{ status: 'failed', fullName: 't' }] })));
    const guard = (mainReds: string[], parentReds: string[], cleanReds: string[]): string[] => {
      const root = (mkdirSync(resolve('.scratch'), { recursive: true }), mkdtempSync(join(resolve('.scratch'), 'mq-guard-')));
      const put = (reds: string[]) => (step: string[]) => {
        writeFileSync(outFile(step), red(root, reds));
      };
      return repoTestsGuard(root, join(root, 'parent'), put(parentReds), put(cleanReds), (step) => {
        put(mainReds)(step);
        return { status: 1 };
      }).fresh;
    };
    it('the parent and clean reruns run only the failing files, not the whole project', () => {
      expect(failingFiles(['tests/repo/b.test.ts :: x', 'tests/repo/a.test.ts :: y', 'tests/repo/b.test.ts :: z'])).toEqual(['tests/repo/a.test.ts', 'tests/repo/b.test.ts']);
      const root = (mkdirSync(resolve('.scratch'), { recursive: true }), mkdtempSync(join(resolve('.scratch'), 'mq-guard-')));
      const steps: string[][] = [];
      const put = (reds: string[]) => (step: string[]) => {
        steps.push(step);
        writeFileSync(outFile(step), red(root, reds));
      };
      repoTestsGuard(root, join(root, 'parent'), put([]), put([]), (step) => {
        put(['env'])(step);
        return { status: 1 };
      });
      const [, parentStep, cleanStep] = steps;
      for (const s of [parentStep, cleanStep]) expect((s as string[]).filter((a) => a.endsWith('.test.ts'))).toEqual(['tests/repo/env.test.ts']);
    });
    it('a red only in the main checkout (untracked inputs) is not fresh', () => {
      expect(guard(['env'], [], [])).toEqual([]);
    });
    it('a red that stays red in a clean worktree of the merge and not on the parent is still fresh', () => {
      expect(guard(['env', 'real'], [], ['real'])).toEqual(['tests/repo/real.test.ts :: t']);
    });
  });
});

describe('a whole-project repo run is wall-clock bounded (mq-full-fallback-bound-1223)', () => {
  it('caps only the unselected run and recognises a timeout', () => {
    expect(repoRunCapMs(undefined)).toBe(FULL_RUN_CAP_MS);
    expect(repoRunCapMs(['tests/repo/a.test.ts'])).toBeUndefined();
    expect(runTimedOut({ status: null, signal: 'SIGTERM' })).toBe(true);
    expect(runTimedOut({ status: 1 })).toBe(false);
  });
  it('a timed-out full run keeps the merge: no fresh reds, a warn line', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const root = mkdtempSync(join(resolve('.scratch'), 'mq-cap-'));
    const r = repoTestsGuard(root, '/p', () => ({}), undefined, () => ({ status: null, signal: 'SIGTERM' }));
    expect(r.fresh).toEqual([]);
    expect(r.log.join(' ')).toMatch(/cap/);
  });
});
