import { describe, expect, it } from 'vitest';
import { orderLongestFirst, parseRunFiles, RUN_FILES_ENV, runFilesOf, splitHead } from '../../tools/ci/e2e-order';
import { readFileSync } from 'node:fs';
import { parseArgs } from '../../tools/ci/e2e-route-args';
import { buildSpec, ORDERED_CONFIG, snapshotHasFile } from '../../tools/ci/e2e-route-remote';
import { execFileSync } from 'node:child_process';

const durations = { specs: { 'a.spec.ts': { sec: 10 }, 'b.spec.ts': { sec: 500 }, 'c.spec.ts': { sec: 100 }, 'd.spec.ts': { sec: 100 } } };

describe('e2e longest-first order', () => {
  it('sorts by descending cost, ties by name', () => {
    expect(orderLongestFirst(durations, ['a.spec.ts', 'c.spec.ts', 'b.spec.ts', 'd.spec.ts'])).toEqual(['b.spec.ts', 'c.spec.ts', 'd.spec.ts', 'a.spec.ts']);
  });
  it('puts specs missing from the durations at the tail, by name', () => {
    expect(orderLongestFirst(durations, ['z.spec.ts', 'a.spec.ts', 'new.spec.ts', 'b.spec.ts'])).toEqual(['b.spec.ts', 'a.spec.ts', 'new.spec.ts', 'z.spec.ts']);
  });
  it('takes only the costliest known specs as the head; the rest keep name order', () => {
    expect(splitHead(durations, ['a.spec.ts', 'b.spec.ts', 'c.spec.ts', 'd.spec.ts', 'new.spec.ts'], 2)).toEqual({ head: ['b.spec.ts', 'c.spec.ts'], rest: ['a.spec.ts', 'd.spec.ts', 'new.spec.ts'] });
  });
  it('splitHead over a run file list picks only run files', () => {
    const files = ['a.spec.ts', 'b.spec.ts', 'c.spec.ts', 'd.spec.ts'];
    expect(splitHead(durations, files, 2, ['a.spec.ts', 'd.spec.ts', 'c.spec.ts']).head).toEqual(['c.spec.ts', 'd.spec.ts']);
    expect(splitHead(durations, files, 2, undefined).head).toEqual(['b.spec.ts', 'c.spec.ts']);
  });
  it('the router passes the run spec files in the env of an ordered full job only', () => {
    const src = { sha: 'abc' } as never;
    const p = parseArgs(['run', 'tests/e2e/b.spec.ts', 'tests/e2e/a.spec.ts:12']);
    expect(buildSpec(p, 'id', 'full', src).env[RUN_FILES_ENV]).toBe('a.spec.ts,b.spec.ts');
    expect(buildSpec(p, 'id', 'short', src).env[RUN_FILES_ENV]).toBeUndefined();
    expect(buildSpec(parseArgs(['run']), 'id', 'full', src).env[RUN_FILES_ENV]).toBeUndefined();
    expect(runFilesOf(['--grep', 'x', 'tests/e2e/z.spec.ts'])).toEqual(['z.spec.ts']);
    expect(parseRunFiles('a.spec.ts,b.spec.ts')).toEqual(['a.spec.ts', 'b.spec.ts']);
    expect(parseRunFiles('')).toBeUndefined();
  });
  it('the ordered config keeps chromium-small for arcade, arcade-super and tester-mode specs', () => {
    // Static check: importing the config needs a browser slot (assertBrowserSlot), so read the sources.
    const cfg = readFileSync('playwright.ordered.config.ts', 'utf8');
    const baseCfg = readFileSync('playwright.config.ts', 'utf8');
    expect(cfg).toMatch(/name: 'chromium-small'[^\n]*testMatch: SMALL_VIEWPORT_SPECS/);
    expect(cfg).toMatch(/width: 640, height: 360/);
    expect(cfg).toMatch(/name: 'chromium', testIgnore: \[\.\.\.SMALL_VIEWPORT_SPECS/);
    expect(cfg).toMatch(/import base, \{ SMALL_VIEWPORT_SPECS \} from '\.\/playwright\.config'/);
    const list = /export const SMALL_VIEWPORT_SPECS = \[([^\]]*)\]/.exec(baseCfg)?.[1] ?? '';
    for (const f of ['arcade', 'arcade-super', 'tester-mode']) expect(list).toContain(`/${f}\\.spec\\.ts$/`);
  });
  it('the full lane command uses the ordered config, other lanes do not', () => {
    const src = { sha: 'abc' } as never;
    const p = parseArgs(['run']);
    expect(buildSpec(p, 'id', 'full', src).command).toEqual(expect.arrayContaining(['--config', ORDERED_CONFIG]));
    expect(buildSpec(p, 'id', 'short', src).command).not.toContain(ORDERED_CONFIG);
  });
  it('a full run on a commit without the ordered config uses the default config (job 20261222-120930 failed in 9 s)', () => {
    const src = { sha: 'abc' } as never;
    const cmd = buildSpec(parseArgs(['run']), 'id', 'full', src, false, '', false).command;
    expect(cmd).not.toContain(ORDERED_CONFIG);
    expect(cmd).not.toContain('--config');
  });
  it('snapshotHasFile reads the snapshot commit, not the working tree', () => {
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 30_000 }).trim();
    expect(snapshotHasFile(process.cwd(), head, 'package.json')).toBe(true);
    expect(snapshotHasFile(process.cwd(), head, 'no-such-file.config.ts')).toBe(false);
  });
});
