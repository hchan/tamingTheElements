import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import type { PcRun } from '../../tools/ci/pc-run';
import { LEDGER_FILE } from '../../tools/ci/pc-run-ledger';
import { LAST_GREEN_MAX_AGE_MS } from '../../tools/ci/nightly-target';

const TIP = 'c'.repeat(40);
const GREEN = 'a'.repeat(40);
const NOW = new Date('2026-12-01T23:00:00Z');
let dir: string;
let out: string;

const ok = (stdout = ''): RunResult => ({ code: 0, stdout, stderr: '' });
const run = (cmd: string, args: readonly string[]): RunResult => {
  if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${TIP}\n`);
  if (cmd === 'git' && args[0] === 'rev-list') return ok('5\n');
  if (cmd === 'corepack') return { code: 0, stdout: 'detached: pnpm e2e:remote -- --pc-attach raw-9\n', stderr: '' };
  return ok();
};
const deps = (env: Record<string, string> = {}): Deps => ({ env, repo: join(dir, 'repo'), statusDir: join(dir, 'gate'), now: () => NOW, run: (c, a) => run(c, a), out: (s) => { out += s; }, err: () => undefined });
const FRESH = new Date(NOW.getTime() - LAST_GREEN_MAX_AGE_MS / 2).toISOString();
const row = (sha: string, finishedAt: string): PcRun => ({ runId: '20261201-100000-unit-abc123', kind: 'gate', sha, lastGreenSha: null, suspect: { from: null, to: sha, count: 0 }, machine: 'pc', verdict: 'ok', code: 0, failing: [], logPath: null, stage: null, next: 'none', finishedAt });

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-ledger-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  mkdirSync(join(dir, 'gate'), { recursive: true });
  out = '';
});
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('nightly target from the pc:greens ledger', () => {
  it('targets the ledger green when the status history no longer has it (not the tip)', () => {
    writeFileSync(join(dir, 'gate', LEDGER_FILE), `${JSON.stringify(row(GREEN, FRESH))}\n`);
    expect(submit(deps())).toBe(0);
    expect(out).toContain(`target ${GREEN.slice(0, 7)} (last-green`);
  });
  it('with no ledger rows and no PC-gate status it falls back to the tip', () => {
    expect(submit(deps())).toBe(0);
    expect(out).toContain(`target ${TIP.slice(0, 7)} (tip`);
  });
  it('a ledger green older than 24 h is not trusted', () => {
    writeFileSync(join(dir, 'gate', LEDGER_FILE), `${JSON.stringify(row(GREEN, '2026-11-29T12:00:00Z'))}\n`);
    submit(deps());
    expect(out).toContain(`target ${TIP.slice(0, 7)} (tip`);
  });
  it('TTE_NIGHTLY_TARGET=tip still wins over the ledger', () => {
    writeFileSync(join(dir, 'gate', LEDGER_FILE), `${JSON.stringify(row(GREEN, FRESH))}\n`);
    submit(deps({ TTE_NIGHTLY_TARGET: 'tip' }));
    expect(out).toContain(`target ${TIP.slice(0, 7)} (tip`);
  });
});
