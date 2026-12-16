import { describe, expect, it } from 'vitest';
import { assertCleanTree, assertPagesBranch, assertPushed, commitMessage, localBuildArgs, parseCliArgs as parseDeploy, pushArgs, scratchDir } from '../../tools/ci/deploy-pages';
import { loadReport, summarize } from '../../tools/ci/e2e-flake';
import { exitCodeFor, formatSummary, parseCliArgs as parseCi, planSteps } from '../../tools/ci/local-ci';

describe('ci:local', () => {
  it('parses --fast and rejects unknown args', () => {
    expect(parseCi([])).toEqual({ fast: false });
    expect(parseCi(['--fast'])).toEqual({ fast: true });
    expect(() => parseCi(['--nope'])).toThrow(/Unknown argument/);
  });

  it('fast mode runs no browsers and says so', () => {
    const { run, skipped } = planSteps({ fast: true });
    expect(run.map((s) => s.name)).toEqual(['lint', 'typecheck', 'depcruise', 'test', 'test:dom', 'test:legacy', 'build', 'size:check']);
    expect(skipped.length).toBeGreaterThan(0);
    expect(skipped.every((s) => s.status === 'skip' && s.note.includes('--fast'))).toBe(true);
  });

  it('full mode runs e2e and only launchable engines, reporting the rest as skipped', () => {
    const { run, skipped } = planSteps({ fast: false }, new Set(['chromium']));
    const names = run.map((s) => s.name);
    expect(names).toContain('e2e:pages');
    expect(names).toContain('test:browser (chromium)');
    expect(names).not.toContain('test:browser (firefox)');
    expect(skipped.map((s) => s.name)).toEqual(['test:browser (firefox)', 'test:browser (webkit)']);
  });

  it('exits non-zero only when a step failed', () => {
    const ok = { name: 'a', status: 'pass', seconds: 1, note: '' } as const;
    expect(exitCodeFor([ok, { ...ok, status: 'skip' }])).toBe(0);
    expect(exitCodeFor([ok, { ...ok, status: 'fail' }])).toBe(1);
    expect(formatSummary([ok])).toContain('PASS');
  });
});

describe('deploy:pages', () => {
  it('scratchDir defaults to ~/claudetmp and honours TTE_DEPLOY_SCRATCH', () => {
    expect(scratchDir({}, '/home/u')).toBe('/home/u/claudetmp');
    expect(scratchDir({ TTE_DEPLOY_SCRATCH: '' }, '/home/u')).toBe('/home/u/claudetmp');
    expect(scratchDir({ TTE_DEPLOY_SCRATCH: '/w/.scratch' }, '/home/u')).toBe('/w/.scratch');
  });
  it('parses --dry-run', () => {
    expect(parseDeploy([])).toEqual({ dryRun: false, branch: 'gh-pages' });
    expect(parseDeploy(['--dry-run']).dryRun).toBe(true);
    expect(() => parseDeploy(['--bogus'])).toThrow(/Unknown argument/);
  });

  it('refuses any target other than gh-pages', () => {
    expect(() => parseDeploy(['--branch', 'main'])).toThrow(/Refusing/);
    expect(() => parseDeploy(['--branch=master'])).toThrow(/Refusing/);
    expect(() => { assertPagesBranch(''); }).toThrow(/Refusing/);
    expect(() => pushArgs('main')).toThrow(/Refusing/);
    expect(pushArgs('gh-pages')).toEqual(['push', '--force', 'origin', 'HEAD:gh-pages']);
  });

  it('refuses a dirty tree and an unpushed HEAD', () => {
    expect(() => { assertCleanTree(' M src/x.ts\n'); }).toThrow(/dirty/);
    expect(() => { assertCleanTree('?? new.txt'); }).toThrow(/dirty/);
    expect(() => { assertCleanTree(''); }).not.toThrow();
    expect(() => { assertPushed(false); }).toThrow(/not pushed/);
    expect(() => { assertPushed(true); }).not.toThrow();
  });

  it('always rebuilds dist-pages locally for the Pages subpath', () => {
    const a = localBuildArgs('vite.js');
    expect(a).toEqual(expect.arrayContaining(['build', '--outDir', 'dist-pages', '--base', '/tamingTheElements/', '--emptyOutDir']));
  });

  it('formats the commit message', () => {
    expect(commitMessage('abc1234', '0.1.0')).toBe('Deploy abc1234 (0.1.0)');
  });
});

describe('e2e:flake --summary-json', () => {
  it('summarises runs, passes, duration percentiles and the smoke tag per test', () => {
    const res = (status: string, duration: number) => ({ status, duration });
    const rows = summarize({
      suites: [
        {
          suites: [
            {
              specs: [
                { title: 'boots @smoke', file: 'a.spec.ts', tests: [{ results: [res('passed', 100), res('passed', 300), res('failed', 200), res('skipped', 0)] }] },
                { title: 'other', file: 'b.spec.ts', tags: ['@smoke'], tests: [{ results: [res('passed', 5)] }] },
                { title: 'plain', file: 'b.spec.ts', tests: [{ results: [res('passed', 7)] }] },
              ],
            },
          ],
        },
      ],
    });
    expect(rows[0]).toEqual({ key: 'a.spec.ts: boots @smoke', runs: 3, passes: 2, p50Ms: 200, p90Ms: 300, maxMs: 300, smoke: true });
    expect(rows.map((r) => [r.key, r.smoke])).toEqual([
      ['a.spec.ts: boots @smoke', true],
      ['b.spec.ts: other', true],
      ['b.spec.ts: plain', false],
    ]);
  });
});

describe('e2e:flake report loading', () => {
  const rep = JSON.stringify({ suites: [] });
  const missing = (): string => {
    throw new Error('ENOENT');
  };
  it('reads the report file when present', () => {
    expect(loadReport(() => rep, 'r.json', '')).toEqual({ suites: [] });
  });
  it('falls back to the JSON the reporter wrote to stdout when the file is missing', () => {
    expect(loadReport(missing, 'r.json', rep)).toEqual({ suites: [] });
  });
  it('finds the JSON after list-reporter lines (PC router stdout)', () => {
    const mixed = `Running 2 tests using 1 worker\n  ok 1 a.spec.ts:3:1 > t (1.0s)\n${JSON.stringify({ suites: [] }, null, 2)}\n`;
    expect(loadReport(missing, 'r.json', mixed)).toEqual({ suites: [] });
  });
  it('throws with both causes when neither has a report', () => {
    expect(() => loadReport(missing, 'r.json', 'build error')).toThrow(/no JSON report produced \(ENOENT; .*JSON/);
  });
});
