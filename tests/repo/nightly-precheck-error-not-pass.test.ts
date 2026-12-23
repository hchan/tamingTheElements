import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readStatus, submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('c');
let dir: string;
let calls: { cmd: string; args: string[] }[];

const ok = (stdout = ''): RunResult => ({ code: 0, stdout, stderr: '' });
const deps = (run: (cmd: string, args: readonly string[]) => RunResult): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-11-20T06:00:00Z'),
  run: (cmd, args) => {
    calls.push({ cmd, args: [...args] });
    return run(cmd, args);
  },
  out: () => undefined,
  err: () => undefined,
});
const cancelled = (): boolean => calls.some((c) => c.args.includes('--pc-cancel'));

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-precheck-err-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  mkdirSync(join(dir, 'gate'), { recursive: true });
  // A directory where the result file goes makes writePrecheck throw after the gate ran.
  mkdirSync(join(dir, 'gate', 'nightly-precheck.json', 'blocker'), { recursive: true });
  calls = [];
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('a precheck that throws after a red gate:commit still blocks the submit', () => {
  it('ends not-run and cancels the already queued job', () => {
    const run = (cmd: string, args: readonly string[]): RunResult => {
      if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${SHA}\n`);
      if (cmd === 'corepack' && args.includes('gate:commit')) return { code: 1, stdout: ' FAIL  tests/repo/x.test.ts > a\n', stderr: '' };
      if (cmd === 'corepack' && args.includes('tsx')) return ok('detached: pnpm e2e:remote -- --pc-attach raw-9 | --pc-cancel raw-9\n');
      return ok();
    };
    expect(submit(deps(run))).toBe(0);
    expect(readStatus(join(dir, 'gate'))?.state).toBe('not-run');
    expect(cancelled()).toBe(true);
  });
});
