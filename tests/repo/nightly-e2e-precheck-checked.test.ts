import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readStatus, status, submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('b');
let dir: string;
let calls: { cmd: string; args: string[] }[];
let out: string;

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
  out: (s) => { out += s; },
  err: () => undefined,
});
const precheckFile = (): string => join(dir, 'gate', 'nightly-precheck.json');

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-checked-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  mkdirSync(join(dir, 'gate'), { recursive: true });
  calls = [];
  out = '';
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly-e2e reads the precheck result checked', () => {
  it('status prints one unreadable line and skips the stale-red and rerun lines for a corrupt file', () => {
    writeFileSync(precheckFile(), '{"schema":1,"sha":');
    expect(status(deps(() => ok()))).toBe(0);
    const lines = out.split('\n').filter((l) => l.startsWith('precheck: unreadable'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(precheckFile());
    expect(lines[0]).toContain('invalid JSON');
    expect(out).not.toContain('precheck gate:commit at');
    expect(calls.some((c) => c.args.includes('vitest'))).toBe(false);
  });
  it('status prints no unreadable line for a valid or a missing file', () => {
    status(deps(() => ok()));
    expect(out).not.toContain('unreadable');
    out = '';
    writeFileSync(precheckFile(), JSON.stringify({ schema: 1, sha: SHA, pass: true, finishedAt: '2026-11-20T05:00:00Z' }));
    status(deps(() => ok()));
    expect(out).toContain('precheck gate:commit at bbbbbbb: pass');
    expect(out).not.toContain('unreadable');
  });

  const redRun = (corrupt: boolean) => {
    let revs = 0;
    return (cmd: string, args: readonly string[]): RunResult => {
      if (cmd === 'git' && args[0] === 'rev-parse') {
        // The second rev-parse is the staleness check, right before the reason reads the saved precheck.
        if (++revs === 2 && corrupt) writeFileSync(precheckFile(), 'not json');
        return ok(`${SHA}\n`);
      }
      if (cmd === 'corepack' && args.includes('gate:commit')) return { code: 1, stdout: ' FAIL  tests/repo/x.test.ts > a\n', stderr: '' };
      // The router queues the PC job before the precheck runs; a red precheck then cancels it.
      if (cmd === 'corepack' && args.includes('tsx')) return ok('detached: pnpm e2e:remote -- --pc-attach raw-9 | --pc-cancel raw-9\n');
      return ok();
    };
  };
  it('the not-run reason names the corrupt file and why', () => {
    expect(submit(deps(redRun(true)))).toBe(0);
    const reason = readStatus(join(dir, 'gate'))?.reason ?? '';
    expect(reason.startsWith('precheck failed at bbbbbbb')).toBe(true);
    expect(reason).toContain('nightly-precheck.json');
    expect(reason).toContain('invalid JSON');
  });
  it('the not-run reason with a valid file is unchanged', () => {
    expect(submit(deps(redRun(false)))).toBe(0);
    expect(readStatus(join(dir, 'gate'))?.reason).toBe('precheck failed at bbbbbbb: tests/repo/x.test.ts > a (1); not submitted');
  });
});
