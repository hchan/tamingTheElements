import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readStatus, submit, submitRetry, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('d');
let dir: string;
let out: string;
let routerOk: boolean;
let routerCalls: number;
let now: Date;

const ok = (stdout = '', stderr = ''): RunResult => ({ code: 0, stdout, stderr });
const deps = (up: boolean): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => now,
  run: (cmd, args) => {
    if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${SHA}\n`);
    if (cmd === 'corepack' && args.includes('tsx')) {
      routerCalls += 1;
      return routerOk ? ok('detached: pnpm e2e:remote -- --pc-attach raw-9\n', 'queued raw-9\n') : { code: 3, stdout: '', stderr: 'ssh: connect refused' };
    }
    return ok();
  },
  out: (s) => { out += s; },
  err: () => undefined,
  localOffsetMin: () => 0,
  pcProbeUp: () => up,
});

const realPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
beforeEach(() => {
  Object.defineProperty(process, 'platform', { value: 'darwin', configurable: true });
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-submit-failed-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  out = '';
  routerOk = false;
  routerCalls = 0;
  now = new Date(2026, 11, 1, 23, 0);
});
afterEach(() => {
  if (realPlatform) Object.defineProperty(process, 'platform', realPlatform);
  rmSync(dir, { recursive: true, force: true });
});

describe('a failed nightly submit is explained and retried once', () => {
  it('records the exit code and router error text in the not-run reason', () => {
    submit(deps(true));
    const s = readStatus(join(dir, 'gate'));
    expect(s?.state).toBe('not-run');
    expect(s?.exit).toBe(3);
    expect(s?.reason).toMatch(/\(exit 3\)/);
    expect(s?.reason).toContain('connect refused');
  });
  it('submit-retry submits again when the PC probe is up, then not a second time', () => {
    submit(deps(true));
    now = new Date(2026, 11, 2, 0, 15);
    routerOk = true;
    submitRetry(deps(true));
    expect(out).toContain('resubmit: submit failed');
    expect(readStatus(join(dir, 'gate'))?.state).toBe('pending');
    const calls = routerCalls;
    submitRetry(deps(true));
    expect(routerCalls).toBe(calls); // pending is not a failed submit: no third submit
  });
  it('submit-retry does nothing while the PC probe is down', () => {
    submit(deps(true));
    now = new Date(2026, 11, 2, 0, 15);
    routerOk = true;
    const calls = routerCalls;
    submitRetry(deps(false));
    expect(out).toContain('PC probe is down');
    expect(routerCalls).toBe(calls);
    expect(readStatus(join(dir, 'gate'))?.state).toBe('not-run');
  });
});
