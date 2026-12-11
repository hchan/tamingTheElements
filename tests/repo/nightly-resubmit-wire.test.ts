import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submitRetry, type Deps } from '../../tools/ci/nightly-e2e';
import { readResubmitCount } from '../../tools/ci/nightly-resubmit';
import { notRunStatus, type NightlyStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
let dir: string;
let out: string;
let fetches: number;
let lost: NightlyStatus;

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-resubmit-wire-'));
  mkdirSync(join(dir, 'gate'), { recursive: true });
  out = '';
  fetches = 0;
  lost = notRunStatus(SHA, new Date(2026, 11, 1, 1, 0).toISOString(), new Date(2026, 11, 1, 1, 30).toISOString(), 93, 'PC job lost');
  writeLost();
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const writeLost = (): void => {
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(lost));
};

// A submit starts with `git fetch origin main`; the stub fails it, so the run ends not-run without touching a PC.
const deps = (up: boolean): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date(2026, 11, 1, 1, 45),
  run: (cmd, args) => {
    if (cmd === 'git' && args[0] === 'fetch') fetches += 1;
    return { code: cmd === 'git' && args[0] === 'fetch' ? 1 : 0, stdout: '', stderr: '' };
  },
  out: (s) => {
    out += s;
  },
  err: () => undefined,
  localOffsetMin: () => 0,
  pcProbeUp: () => up,
});

describe('submit-retry resubmits a lost PC job once', () => {
  it('submits exactly once when the PC is up, never twice for the same lost run', () => {
    submitRetry(deps(true));
    expect(fetches).toBe(1);
    expect(out).toContain('resubmit: PC job lost');
    expect(readResubmitCount(join(dir, 'gate'), lost)).toBe(1);
    writeLost(); // the resubmit overwrote the status; restore the lost row to prove the marker alone blocks a second submit
    submitRetry(deps(true));
    expect(fetches).toBe(1);
    expect(out).toContain('already resubmitted');
  });
  it('does not submit while the PC is down', () => {
    submitRetry(deps(false));
    expect(fetches).toBe(0);
    expect(out).toContain('probe is down');
    expect(readResubmitCount(join(dir, 'gate'), lost)).toBe(0);
  });
});
