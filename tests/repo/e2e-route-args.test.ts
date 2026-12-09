import { describe, expect, it } from 'vitest';
import { LINE_FILTER_EXIT, LineFilterError, main, buildSpec, limitsOf, newId, pickLane, policyOf, redact, repeatOf, route, serverTrouble, summarize, UsageError } from '../../tools/ci/e2e-route';
import { ciSet } from '../../tools/ci/e2e-route-args';
import { renderJob } from '../../tools/ci/pc-job';
import { P } from './e2e-route-testkit';

describe('parseArgs', () => {
  it('splits router flags from Playwright args and drops bare --', () => {
    const p = P('run', '--', '--pc-lane', 'short', '--pc-include', 'a/b', '--pc-fetch', 'c', '--pc-detach', '--workers', '2', '--grep', 'x y', 'tests/e2e/a.spec.ts');
    expect(p).toMatchObject({ kind: 'run', lane: 'short', include: ['a/b'], fetch: ['c'], detach: true, workers: 2, rest: ['--grep', 'x y', 'tests/e2e/a.spec.ts'] });
  });
  it('--smoke switches the kind; --pc and --local conflict; bad values throw', () => {
    expect(P('run', '--smoke').kind).toBe('smoke');
    expect(() => P('run', '--pc', '--local')).toThrow(UsageError);
    expect(() => P('run', '--pc-lane', 'x')).toThrow(UsageError);
    expect(() => P('run', '--pc-attach')).toThrow(UsageError);
    expect(() => P('nope')).toThrow(UsageError);
  });
  it('--workers passes through for flake (the flake tool has its own flags)', () => {
    expect(P('flake', '--workers', '2').rest).toEqual(['--workers', '2']);
  });
});

describe('spec :LINE filters', () => {
  it('parseArgs rejects x.spec.ts:12 and x.spec.ts:12:3 but not plain paths or -g titles', () => {
    expect(() => P('run', '--', 'tests/e2e/a.spec.ts:12')).toThrow(LineFilterError);
    expect(() => P('run', 'tests/e2e/a.spec.ts:12:3')).toThrow(/:LINE suffix/);
    expect(P('run', 'tests/e2e/a.spec.ts', '-g', 'x:12').rest).toEqual(['tests/e2e/a.spec.ts', '-g', 'x:12']);
  });
  it('main exits with its own code before any routing', async () => {
    expect(LINE_FILTER_EXIT).toBe(98);
    expect(await main(['run', '--', 'tests/e2e/a.spec.ts:12'], {}, '.')).toBe(LINE_FILTER_EXIT);
  });
});

describe('parseArgs: more branches', () => {
  it('--pc-lane accepts short and full only', () => {
    expect(P('run', '--pc-lane', 'full').lane).toBe('full');
    expect(P('run', '--pc-lane', 'short').lane).toBe('short');
    expect(() => P('run', '--pc-lane', 'unit')).toThrow(UsageError);
    expect(() => P('run', '--pc-lane')).toThrow(UsageError);
  });
  it('--workers rejects 0, negatives and non-numbers; accepts a positive integer', () => {
    expect(() => P('run', '--workers', '0')).toThrow(UsageError);
    expect(() => P('run', '--workers', '-1')).toThrow(UsageError);
    expect(() => P('run', '--workers', 'abc')).toThrow(UsageError);
    expect(() => P('run', '--workers', '2.5')).toThrow(UsageError);
    expect(() => P('run', '--workers', '3abc')).toThrow(UsageError);
    expect(() => P('run', '--workers', '9007199254740992')).toThrow(UsageError);
    expect(() => P('run', '--workers', '99999999999999999999')).toThrow(UsageError);
    expect(() => P('run', '--workers', '007')).toThrow(UsageError);
    expect(P('run', '--workers', '9007199254740991').workers).toBe(Number.MAX_SAFE_INTEGER);
    expect(P('run', '--workers', '2').workers).toBe(2);
    expect(() => P('run', '--workers')).toThrow(UsageError);
    expect(P('run', '--workers', '3').workers).toBe(3);
  });
  it('--pc-include and --pc-fetch accumulate in order', () => {
    const p = P('run', '--pc-include', 'a', '--pc-include', 'b', '--pc-fetch', 'x', '--pc-fetch', 'y');
    expect(p.include).toEqual(['a', 'b']);
    expect(p.fetch).toEqual(['x', 'y']);
    expect(() => P('run', '--pc-fetch')).toThrow(UsageError);
    expect(() => P('run', '--pc-include', '--pc-detach')).toThrow(UsageError);
  });
  it('--pc-attach and --pc-cancel take an id and stay out of rest', () => {
    expect(P('run', '--pc-attach', 'job-1')).toMatchObject({ attach: 'job-1', rest: [] });
    expect(P('run', '--pc-cancel', 'job-2')).toMatchObject({ cancel: 'job-2', rest: [] });
    expect(() => P('run', '--pc-cancel')).toThrow(UsageError);
  });
});

describe('fallback policy and limits', () => {
  it('parses --pc-only', () => {
    expect(P('run', '--pc-only').pcOnly).toBe(true);
    expect(P('run').pcOnly).toBeUndefined();
  });

  it('parses --pc-fallback; the flag beats TTE_E2E_FALLBACK; bad values throw', () => {
    expect(P('run', '--pc-fallback', 'wait').fallback).toBe('wait');
    expect(() => P('run', '--pc-fallback', 'x')).toThrow(UsageError);
    expect(policyOf(P('run'), {})).toBe('wait');
    expect(policyOf(P('run'), { TTE_E2E_FALLBACK: 'fail' })).toBe('fail');
    expect(policyOf(P('run', '--pc-fallback', 'wait'), { TTE_E2E_FALLBACK: 'fail' })).toBe('wait');
    expect(() => policyOf(P('run'), { TTE_E2E_FALLBACK: 'bogus' })).toThrow(UsageError);
  });
  it('reads the limit env vars', () => {
    expect(limitsOf({})).toMatchObject({ macLoadMax: 14, macLoadWaitSec: 900, pcBusyWaitSec: 600 });
    expect(limitsOf({ TTE_MAC_LOAD_MAX: '8', TTE_PC_BUSY_WAIT_SEC: 'x' })).toMatchObject({ macLoadMax: 8, pcBusyWaitSec: 600 });
  });
});

describe('route table', () => {
  const ALIAS = 'box';
  it('goes remote only with a configured alias', () => {
    expect(route(P('run'), {}, undefined)).toEqual({ where: 'local' });
    expect(route(P('run'), {}, ALIAS)).toEqual({ where: 'remote' });
    expect(route(P('smoke', '--pc'), {}, ALIAS)).toEqual({ where: 'remote' });
  });
  it('--pc without an alias is refused', () => {
    expect(route(P('run', '--pc'), {}, undefined).where).toBe('refuse');
  });
  it('CI, TTE_E2E_LOCAL and --list stay local', () => {
    expect(route(P('run'), { CI: 'true' }, undefined)).toEqual({ where: 'local' });
    expect(route(P('run'), { CI: 'true', TTE_ALLOW_MAC_E2E: '1' }, ALIAS)).toEqual({ where: 'local' });
    expect(route(P('run'), { TTE_E2E_LOCAL: '1' }, undefined)).toEqual({ where: 'local' });
    expect(route(P('run', '--', '--list'), {}, ALIAS)).toEqual({ where: 'local' });
  });
  it('CI with a remote is refused unless TTE_ALLOW_MAC_E2E=1; --list stays local', () => {
    expect(route(P('run'), { CI: '1' }, ALIAS).where).toBe('refuse');
    expect(route(P('smoke'), { CI: 'true' }, ALIAS).where).toBe('refuse');
    expect(route(P('run', '--', '--list'), { CI: '1' }, ALIAS)).toEqual({ where: 'local' });
  });
  it('only a truthy CI counts: CI=false, 0 and empty are not CI', () => {
    for (const v of ['false', 'FALSE', '0', '', ' ']) expect(route(P('run'), { CI: v }, ALIAS)).toEqual({ where: 'remote' });
    expect(route(P('run'), { CI: 'false' }, undefined)).toEqual({ where: 'local' });
  });
  it('--local is refused with a remote unless TTE_ALLOW_MAC_E2E=1; free without one', () => {
    expect(route(P('run', '--local'), {}, ALIAS).where).toBe('refuse');
    expect(route(P('run', '--local'), { TTE_ALLOW_MAC_E2E: '1' }, ALIAS)).toEqual({ where: 'local' });
    expect(route(P('run', '--local'), {}, undefined)).toEqual({ where: 'local' });
  });
  it('TTE_E2E_LOCAL=1 counts as --local when a remote is set', () => {
    expect(route(P('run'), { TTE_E2E_LOCAL: '1' }, ALIAS).where).toBe('refuse');
    expect(route(P('run'), { TTE_E2E_LOCAL: '1', TTE_ALLOW_MAC_E2E: '1' }, ALIAS)).toEqual({ where: 'local' });
  });
  it('attach, cancel, jobs and status need a remote', () => {
    expect(route(P('run', '--pc-status'), {}, ALIAS)).toEqual({ where: 'remote' });
    expect(route(P('run', '--pc-jobs'), {}, undefined).where).toBe('refuse');
  });
});

describe('lane and spec', () => {
  it('picks by test count, repeats included, with overrides', () => {
    expect(pickLane(P('run', 'a.spec.ts'), () => 10)).toBe('short');
    expect(pickLane(P('run', '--repeat-each', '20', 'a.spec.ts'), () => 10)).toBe('full');
    expect(pickLane(P('run'), () => 400)).toBe('full');
    expect(pickLane(P('run'), () => undefined)).toBe('full');
    expect(pickLane(P('run', '--full', 'a'), () => 1)).toBe('full');
    expect(pickLane(P('run', '--pc-lane', 'short'), () => 999)).toBe('short');
  });
  it('the counter gets the filters without repeat flags', () => {
    let seen: readonly string[] = [];
    pickLane(P('smoke', '--repeat-each=3', 'x.spec.ts'), (a) => ((seen = a), 1));
    expect(seen).toEqual(['--grep', '@smoke', 'x.spec.ts']);
    pickLane(P('flake', '--repeat', '5', '--summary-json', 'o.json', 'y.spec.ts'), (a) => ((seen = a), 1));
    expect(seen).toEqual(['y.spec.ts']);
    expect(repeatOf(['--repeat', '5'])).toBe(5);
    expect(repeatOf(['--repeat-each=4'])).toBe(4);
    expect(repeatOf([])).toBe(1);
  });
  it('builds direct playwright commands (pages adds its config) and a flake command with its summary fetched back', () => {
    const src = { sha: 'a'.repeat(40), bytes: 0 };
    expect(buildSpec(P('pages', '--grep', 'p'), 'i-1', 'short', src).command).toEqual(['corepack', 'pnpm', 'exec', 'playwright', 'test', '--config', 'playwright.pages.config.ts', '--grep', 'p']);
    const smoke = buildSpec(P('run', '--smoke', '--workers', '2'), 'i-1', 'short', src);
    expect(smoke).toMatchObject({ direct: true, workers: 2, preflight: true });
    expect(smoke.command.slice(-2)).toEqual(['--grep', '@smoke']);
    const fl = buildSpec(P('flake', '--repeat', '3', '--summary-json', 'mine.json', 'z.spec.ts'), 'i-1', 'full', src);
    expect(fl.direct).toBe(false);
    expect(fl.command).toEqual(['corepack', 'pnpm', 'exec', 'tsx', 'tools/ci/e2e-flake.ts', '--repeat', '3', 'z.spec.ts', '--summary-json', '.scratch/pc-flake-summary.json']);
    expect(fl.fetch).toContain('.scratch/pc-flake-summary.json');
  });
  it('renders a job the PC accepts (bash -n shape, no host literals) and ids match the transport id rule', () => {
    const spec = buildSpec(P('run', '--grep', 'a b $x'), newId('short'), 'short', { sha: 'a'.repeat(40), bytes: 0 });
    const { jobSh } = renderJob(spec);
    expect(jobSh).toContain(`'a b $x'`);
    expect(spec.id).toMatch(/^\d{8}-\d{6}-short-[0-9a-f]{6}$/);
    expect(spec.id).toMatch(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/);
  });
});

describe('summary and redaction', () => {
  const report = {
    stats: { expected: 52, unexpected: 1, flaky: 0, skipped: 2, duration: 372_000 },
    suites: [
      {
        suites: [
          {
            specs: [
              { title: 'ok', ok: true, file: 'a.spec.ts', line: 1, tests: [] },
              { title: 'bad one', ok: false, file: 'b.spec.ts', line: 7, tests: [{ results: [{ error: { message: '\u001b[31mExpected 1\u001b[0m\nmore' } }] }] },
            ],
          },
        ],
      },
    ],
  };
  it('summarises counts and failures', () => {
    const s = summarize(report);
    expect(s).toMatchObject({ passed: 52, failed: 1, skipped: 2, durationMs: 372_000 });
    expect(s.failures).toEqual([{ file: 'b.spec.ts', line: 7, title: 'bad one', error: 'Expected 1' }]);
  });
  it('redacts addresses, user@host and home paths', () => {
    const ip = ['10', '1', '2', '3'].join('.');
    const who = ['me', 'box.example'].join('@');
    const home = ['', 'home', 'someone', 'x.log'].join('/');
    const out = redact(`ssh ${who} ${ip} ${home} v1.2.3`);
    expect(out).toBe('ssh <user@host> <addr> ~/x.log v1.2.3');
  });
});

describe('serverTrouble', () => {
  const log = [
    '2026-11-18T10:00:00.000Z [port 1 sup 2] start: mode test',
    '2026-11-18T10:00:05.000Z [port 1 sup 2] preview EXITED unexpectedly after 3.0 s: exit 143',
    '2026-11-18T10:00:06.000Z [port 1 sup 2] preview started pid=9',
    '2026-11-18T10:01:00.000Z [port 1 sup 2] gave up: 20 fast failures in a row',
    'continuation line that mentions EXITED',
  ].join('\n');

  it('keeps only trouble lines at or after the run start', () => {
    expect(serverTrouble(log, '')).toHaveLength(2);
    expect(serverTrouble(log, '2026-11-18T10:00:30.000Z')).toEqual([expect.stringContaining('gave up')]);
    expect(serverTrouble('', '')).toEqual([]);
  });

  it('caps at 10 lines', () => {
    const many = Array.from({ length: 30 }, (_, i) => `2026-11-18T10:00:${String(i).padStart(2, '0')}.000Z [port 1 sup 2] preview EXITED`).join('\n');
    expect(serverTrouble(many, '')).toHaveLength(10);
  });
});

describe('ciSet', () => {
  it.each([undefined, '', '0', 'false', 'FALSE', ' false ', '  '])('CI=%j is not CI', (v) => {
    expect(ciSet(v === undefined ? {} : { CI: v })).toBe(false);
  });
  it.each(['1', 'true', 'yes', ' True '])('CI=%j is CI', (v) => {
    expect(ciSet({ CI: v })).toBe(true);
  });
  it('CI=false does not take the CI branch: a PC alias still routes remote', () => {
    expect(route(P('run'), { CI: 'false' }, 'box')).toEqual({ where: 'remote' });
    expect(route(P('run'), { CI: '1' }, 'box').where).toBe('refuse');
  });
});
