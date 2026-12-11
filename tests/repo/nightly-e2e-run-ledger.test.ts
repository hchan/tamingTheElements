import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { collect, submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { foldRuns, readRuns } from '../../tools/ci/run-ledger';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
let dir: string;
let jsonTo: string | undefined;

const ok = (stdout = '', stderr = ''): RunResult => ({ code: 0, stdout, stderr });
const deps = (run: (cmd: string, args: readonly string[]) => RunResult): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-11-20T06:00:00Z'),
  run: (cmd, args, _cwd, e) => {
    jsonTo = e['PLAYWRIGHT_JSON_OUTPUT_FILE'] ?? jsonTo;
    return run(cmd, args);
  },
  out: () => undefined,
  err: () => undefined,
});
const submitRun = (over: (cmd: string, args: readonly string[]) => RunResult | undefined = () => undefined) => (cmd: string, args: readonly string[]): RunResult => {
  const o = over(cmd, args);
  if (o) return o;
  if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${SHA}\n`);
  if (cmd === 'corepack' && args.includes('tsx')) return ok('detached: pnpm e2e:remote -- --pc-attach raw-7 | --pc-cancel raw-7\n', 'queued raw-7 in cpu-full\n');
  return ok();
};
const spec = (file: string, status: string): unknown => ({ file, specs: [{ title: `t ${file}`, file, line: 7, tests: [{ status }] }] });
const attach = (code: number, results: unknown) => (cmd: string): RunResult => {
  if (cmd !== 'corepack') return ok();
  if (jsonTo) writeFileSync(jsonTo, JSON.stringify(results));
  return { code, stdout: '', stderr: `e2e ran on: PC (queue job raw-7, full lane) -> exit ${String(code)}\n` };
};
const runs = (): ReturnType<typeof foldRuns> => foldRuns(readRuns(join(dir, 'gate')));

const realPlatform = process.env['TTE_PLATFORM'];
/** The ledger writer is Mac-only (appendRun refuses off darwin); pin TTE_PLATFORM (which wins over process.platform) so the tests are hermetic on the Linux PC and under an exported TTE_PLATFORM. */
const pinDarwin = (): void => { process.env['TTE_PLATFORM'] = 'darwin'; };
const restorePlatform = (): void => { if (realPlatform === undefined) delete process.env['TTE_PLATFORM']; else process.env['TTE_PLATFORM'] = realPlatform; };

beforeEach(() => {
  pinDarwin();
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-rl-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
});
afterEach(() => {
  restorePlatform();
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly e2e dual-writes the run ledger', () => {
  it('submit + green collect: precheck row and one e2e run with start and end', () => {
    submit(deps(submitRun()));
    collect(deps(attach(0, { suites: [spec('a.spec.ts', 'expected')] })));
    const r = runs();
    expect(r.find((x) => x.kind === 'precheck')).toMatchObject({ machine: 'mac', verdict: 'ok', events: ['start', 'end'] });
    expect(r.find((x) => x.kind === 'e2e')).toMatchObject({ runId: 'raw-7', lane: 'full', machine: 'pc', sha: SHA, verdict: 'ok', rawId: 'raw-7', events: ['start', 'end'], counts: { total: 1, passed: 1 } });
    expect(r.find((x) => x.kind === 'e2e')?.ranOn).toContain('PC');
  });
  it('red collect: verdict red, failing list and redClass', () => {
    submit(deps(submitRun()));
    collect(deps(attach(1, { suites: [spec('a.spec.ts', 'unexpected')] })));
    expect(runs().find((x) => x.kind === 'e2e')).toMatchObject({ verdict: 'red', failing: ['a.spec.ts:7'], redClass: 'unrecorded', code: 1 });
  });
  it('failed router submit leaves a not-run row with the reason', () => {
    submit(deps(submitRun((cmd, args) => (cmd === 'corepack' && args.includes('tsx') ? { code: 3, stdout: '', stderr: 'boom' } : undefined))));
    const e = runs().find((x) => x.kind === 'e2e');
    expect(e).toMatchObject({ verdict: 'not-run', events: ['end'], code: 3 });
    expect(e?.reason).toContain('no job id');
  });
  it('a blocked precheck leaves a red precheck row and a not-run e2e row', () => {
    submit(deps(submitRun((cmd, args) => (cmd === 'corepack' && args.includes('gate:commit') ? { code: 1, stdout: '', stderr: 'red' } : undefined))));
    const r = runs();
    expect(r.find((x) => x.kind === 'precheck')).toMatchObject({ verdict: 'red' });
    expect(r.find((x) => x.kind === 'e2e')).toMatchObject({ verdict: 'not-run' });
    expect(r.find((x) => x.kind === 'e2e')?.reason).toContain('precheck failed');
  });
  it('a ledger that cannot be written never changes the exit code or the status file', () => {
    // A directory where runs.jsonl should be makes appendFileSync throw.
    mkdirSync(join(dir, 'gate', 'runs.jsonl'), { recursive: true });
    expect(submit(deps(submitRun()))).toBe(0);
    expect(collect(deps(attach(0, { suites: [spec('a.spec.ts', 'expected')] })))).toBe(0);
  });
});
