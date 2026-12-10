import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { collect, type Deps } from '../../tools/ci/nightly-e2e';
import { readResubmitCount } from '../../tools/ci/nightly-resubmit';
import { pendingStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('b');
const STARTED = new Date(2026, 11, 1, 1, 0).toISOString();
let dir: string;
let gate: string;
let out: string;
let fetches: number;

const writePending = (): void => {
  writeFileSync(join(gate, 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', STARTED)));
};

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-resubmit-collect-'));
  gate = join(dir, 'gate');
  mkdirSync(gate, { recursive: true });
  out = '';
  fetches = 0;
  writePending();
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

// The router attach exits `routerExit`; a submit starts with `git fetch origin main`, which the stub fails so no PC is touched.
const deps = (routerExit: number, up: boolean): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: gate,
  now: () => new Date(2026, 11, 1, 1, 45),
  run: (cmd, args) => {
    if (cmd === 'git' && args[0] === 'fetch') {
      fetches += 1;
      return { code: 1, stdout: '', stderr: '' };
    }
    if (cmd === 'corepack' && args.includes('--pc-attach')) return { code: routerExit, stdout: '', stderr: '' };
    return { code: 0, stdout: '', stderr: '' };
  },
  out: (s) => {
    out += s;
  },
  err: () => undefined,
  localOffsetMin: () => 0,
  pcProbeUp: () => up,
});

describe('collect resubmits a lost PC job', () => {
  it('submits exactly once when the collect ends lost with the PC up, never twice', () => {
    collect(deps(93, true));
    expect(fetches).toBe(1);
    expect(out).toContain('resubmit: PC job lost');
    expect(readResubmitCount(gate, { startedAt: STARTED } as never)).toBe(1);
    writePending(); // the resubmit overwrote the status; a second lost collect must be blocked by the marker alone
    collect(deps(93, true));
    expect(fetches).toBe(1);
    expect(out).toContain('already resubmitted');
  });
  it('does not submit while the PC probe is down', () => {
    collect(deps(93, false));
    expect(fetches).toBe(0);
    expect(out).toContain('probe is down');
  });
  it('does not submit after a collect that is not a lost job', () => {
    collect(deps(0, true));
    expect(fetches).toBe(0);
    expect(out).not.toContain('resubmit');
  });
});
