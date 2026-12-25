import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXIT_NEW_REPO_RED, rcEntry } from '../../tools/ci/mq-rc';
import { failedRepoTests, failingFiles, repoTestsGuard, repoRunCapMs, runTimedOut, FULL_RUN_CAP_MS, newRepoReds, repoTestsShouldRun, repoTestsStep, UNVERIFIED_MARKER } from '../../tools/ci/merge-queue-repo-guard';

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

describe('a timed-out full run is retried once, and two timeouts are marked (mq-repo-cap-retry-1224)', () => {
  const timeout = { status: null, signal: 'SIGTERM' };
  const outFile = (step: string[]): string => (step.find((a) => a.startsWith('--outputFile=')) as string).slice('--outputFile='.length);
  const json = (root: string, ids: string[]): string => report(ids.map((id) => ({ name: `${root}/tests/repo/${id}.test.ts`, status: 'failed', assertionResults: [{ status: 'failed', fullName: 't' }] })));
  const tempRoot = (): string => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    return mkdtempSync(join(resolve('.scratch'), 'mq-retry-'));
  };
  const SHA = 'c'.repeat(40);
  /** Runs the guard with a runner that plays `attempts` in order (a list of red ids, or 'timeout'); the parent is green. */
  const play = (attempts: (string[] | 'timeout')[], load1 = 5) => {
    const root = tempRoot();
    const steps: string[][] = [];
    let last: string[] = [];
    const r = repoTestsGuard(
      root,
      join(root, 'parent'),
      (step) => { writeFileSync(outFile(step), json(root, [])); },
      (step) => { writeFileSync(outFile(step), json(root, last)); },
      (step) => {
        const a = attempts[steps.length];
        steps.push(step);
        if (a === undefined || a === 'timeout') return timeout;
        last = a;
        // an orphan of the killed first run writes late into the first report: it must not decide the retry
        if (steps.length > 1) writeFileSync(outFile(steps[0] as string[]), json(root, ['orphan']));
        writeFileSync(outFile(step), json(root, a));
        return { status: a.length ? 1 : 0 };
      },
      undefined,
      () => 'abc1234 Merge thing (wp-1)',
      { load1: () => load1, mergeSha: () => SHA },
    );
    const ready = join(root, '.git', 'tte-gate', 'coord', 'ready.md');
    const note = existsSync(ready) ? readFileSync(ready, 'utf8') : '';
    const open = join(root, '.git', 'tte-gate', 'repo-unverified');
    const records = existsSync(open) ? readdirSync(open) : [];
    rmSync(root, { recursive: true, force: true });
    return { r, runs: steps.length, note, records };
  };
  it('at high load a timeout is not retried: one attempt, unverified (mq-unverified-goes-to-pc-1224)', () => {
    const { r, runs, note } = play(['timeout', []], 28);
    expect(runs).toBe(1);
    expect(r.unverified).toBe(true);
    expect(r.fresh).toEqual([]);
    expect(r.log.join('\n')).toMatch(/load1 28\.0 >= 28; not retrying/);
    expect(note).toMatch(/UNVERIFIED repo tests: .*hit its 900 s cap once/);
  });
  it('just under the load line the single retry stays', () => {
    const { r, runs, records } = play(['timeout', []], 27.9);
    expect(runs).toBe(2);
    expect(r.unverified).toBeUndefined();
    expect(records).toEqual([]);
  });
  it('an unverified merge is recorded for the PC gate by its full sha, at high and at normal load', () => {
    expect(play(['timeout', 'timeout']).records).toEqual([SHA]);
    expect(play(['timeout'], 40).records).toEqual([SHA]);
  });
  it('a verdict records nothing', () => {
    expect(play([['real']]).records).toEqual([]);
    expect(play([[]]).records).toEqual([]);
  });
  it('a record that cannot be written says so and asks for a run by hand', () => {
    const root = tempRoot();
    writeFileSync(join(root, '.git'), 'gitdir: elsewhere\n');
    const r = repoTestsGuard(root, '/p', () => ({}), undefined, () => timeout, undefined, () => 'abc Merge x', { load1: () => 1, mergeSha: () => SHA });
    rmSync(root, { recursive: true, force: true });
    expect(r.log.join('\n')).toMatch(/could not record/);
    expect(r.log.filter((l) => l.startsWith(UNVERIFIED_MARKER))[0]).toContain('run tests/repo on main');
  });
  it('timeout then a red retry reports the reds that revert the merge', () => {
    const { r, runs } = play(['timeout', ['real']]);
    expect(runs).toBe(2);
    expect(r.fresh).toEqual(['tests/repo/real.test.ts :: t']);
    expect(r.unverified).toBeUndefined();
  });
  it('timeout then a green retry passes', () => {
    const { r, runs, note } = play(['timeout', []]);
    expect(runs).toBe(2);
    expect(r.fresh).toEqual([]);
    expect(r.unverified).toBeUndefined();
    expect(r.log).toContain('tests/repo pass');
    expect(r.log.join('\n')).toMatch(/retrying once/);
    expect(note).toBe('');
  });
  it('two timeouts keep the merge, run no third time, and mark it in the log and ready.md', () => {
    const { r, runs, note } = play(['timeout', 'timeout']);
    expect(runs).toBe(2);
    expect(r.fresh).toEqual([]);
    expect(r.unverified).toBe(true);
    const marked = r.log.filter((l) => l.startsWith(UNVERIFIED_MARKER));
    expect(marked).toHaveLength(1);
    expect(marked[0]).toContain('abc1234 Merge thing (wp-1)');
    expect(note).toContain(`note: ${String(marked[0])}`);
  });
  it('no timeout runs once', () => {
    const { r, runs, note } = play([[]]);
    expect(runs).toBe(1);
    expect(r.log).toEqual(['tests/repo pass']);
    expect(note).toBe('');
  });
  it('by default the marker names HEAD of the merged checkout', () => {
    const root = tempRoot();
    const r = repoTestsGuard(root, '/p', () => ({}), undefined, () => timeout);
    rmSync(root, { recursive: true, force: true });
    expect(r.log.join('\n')).toMatch(/UNVERIFIED repo tests: merge [0-9a-f]{7,} \S/);
  });
});
