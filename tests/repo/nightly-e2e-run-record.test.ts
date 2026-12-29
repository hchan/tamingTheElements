import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { collect, submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { readStatus } from '../../tools/ci/nightly-e2e-helpers';
import { LEDGER_FILE, readLedger } from '../../tools/ci/pc-run-ledger';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('b');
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
const submitRun = (cmd: string, args: readonly string[]): RunResult => {
  if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${SHA}\n`);
  if (cmd === 'corepack') return ok('detached: pnpm e2e:remote -- --pc-attach raw-9 | --pc-cancel raw-9\n', 'queued raw-9 in cpu-full\n');
  return ok();
};
const spec = (file: string, status: string): unknown => ({ file, specs: [{ title: `t ${file}`, file, line: 7, tests: [{ status }] }] });
const attach = (code: number, results: unknown) => (cmd: string): RunResult => {
  if (cmd !== 'corepack') return ok();
  if (jsonTo) writeFileSync(jsonTo, JSON.stringify(results));
  return { code, stdout: '', stderr: `e2e ran on: PC (queue job raw-9, full lane) -> exit ${String(code)}\n` };
};
const ledger = (): ReturnType<typeof readLedger> => readLedger(join(dir, 'gate', LEDGER_FILE));

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-rec-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  submit(deps(submitRun));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly collect writes a PcRun ledger row', () => {
  it('green run: one e2e-nightly ok row', () => {
    collect(deps(attach(0, { suites: [spec('a.spec.ts', 'expected')] })));
    expect(ledger()).toMatchObject([{ runId: 'raw-9', kind: 'e2e-nightly', sha: SHA, verdict: 'ok', failing: [], next: 'none' }]);
  });
  it('red run: verdict red with the file:line list', () => {
    collect(deps(attach(1, { suites: [spec('a.spec.ts', 'unexpected'), spec('b.spec.ts', 'unexpected')] })));
    expect(ledger()).toMatchObject([{ runId: 'raw-9', verdict: 'red', next: 'fix' }]);
    expect(ledger()[0]?.failing).toEqual(['a.spec.ts:7', 'b.spec.ts:7']);
  });
  it('a stopped collect keeps the run pending, and the next collect records it', () => {
    collect(deps((cmd) => (cmd === 'corepack' ? { code: 130, stdout: '', stderr: 'stopped following raw-9; it goes on running\n' } : ok())));
    expect(readStatus(join(dir, 'gate'))).toMatchObject({ state: 'pending', rawId: 'raw-9' });
    collect(deps(attach(0, { suites: [spec('a.spec.ts', 'expected')] })));
    expect(ledger()).toMatchObject([{ runId: 'raw-9', verdict: 'ok' }]);
  });
  it('collecting twice leaves one row', () => {
    collect(deps(attach(0, { suites: [spec('a.spec.ts', 'expected')] })));
    collect(deps(attach(0, { suites: [spec('a.spec.ts', 'expected')] })));
    expect(ledger()).toHaveLength(1);
  });
});
