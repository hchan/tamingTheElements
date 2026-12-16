import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { notRunStatus } from '../../tools/ci/nightly-status';
import { submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { MAX_TARGET_BEHIND_COMMITS } from '../../tools/ci/nightly-target';

const TIP = 'a'.repeat(40);
const GREEN = 'c'.repeat(40);
let dir: string;
let outs: string[];
let behind: number;
let worktreeCalls: number;

const ok = (stdout = ''): RunResult => ({ code: 0, stdout, stderr: '' });
const deps = (): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-12-06T10:05:00Z'),
  run: (cmd, args) => {
    if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${TIP}\n`);
    if (cmd === 'git' && args[0] === 'rev-list') return ok(`${String(behind)}\n`);
    if (cmd === 'git' && (args[0] === 'worktree' || args[0] === 'checkout')) worktreeCalls += 1;
    return ok();
  },
  out: (s) => { outs.push(s); },
  err: () => undefined,
});

beforeEach(() => {
  outs = [];
  worktreeCalls = 0;
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-stale-target-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(join(dir, 'gate', 'pc-gate-status.json'), JSON.stringify({ state: 'pass', sha: GREEN, lastGreenSha: GREEN, updatedAt: '2026-12-06T09:00:00Z' }));
  writeFileSync(join(dir, 'gate', 'pc-gate-history.jsonl'), `${JSON.stringify({ sha: GREEN, state: 'pass', updatedAt: '2026-12-06T09:00:00Z' })}\n`);
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly:submit refuses a last-green target too far behind main', () => {
  it('skips without submitting when the target is more than the limit behind', () => {
    behind = MAX_TARGET_BEHIND_COMMITS + 1;
    expect(submit(deps())).toBe(0);
    const text = outs.join('');
    expect(text).toContain(`skipped: target ${GREEN.slice(0, 7)} is ${String(behind)} behind main; wait for the PC gate on main`);
    expect(text).not.toContain('submitted');
    expect(worktreeCalls).toBe(0);
  });
  it('--allow-stale submits anyway', () => {
    behind = MAX_TARGET_BEHIND_COMMITS + 1;
    submit(deps(), 'full', { allowStale: true });
    expect(outs.join('')).toContain(`target ${GREEN.slice(0, 7)} (last-green`);
  });
  it('a fresh target (at the limit) is unchanged', () => {
    behind = MAX_TARGET_BEHIND_COMMITS;
    submit(deps());
    const text = outs.join('');
    expect(text).not.toContain('skipped');
    expect(text).toContain(`target ${GREEN.slice(0, 7)} (last-green`);
  });
  describe('resume inside the nightly window', () => {
    const putPrev = (state: 'not-run' | 'pass'): void => {
      const st = { ...notRunStatus(GREEN, '2026-12-16T00:00:00Z', '2026-12-16T00:30:00Z', 130, 'cancelled', ''), state };
      writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(st));
    };
    const at = (h: number): Deps => {
      const now = new Date(2026, 11, 16, h, 48);
      const fresh = new Date(now.getTime() - 3_600_000).toISOString(); // a green 1 h old, inside the age limit
      writeFileSync(join(dir, 'gate', 'pc-gate-status.json'), JSON.stringify({ state: 'pass', sha: GREEN, lastGreenSha: GREEN, updatedAt: fresh }));
      writeFileSync(join(dir, 'gate', 'pc-gate-history.jsonl'), `${JSON.stringify({ sha: GREEN, state: 'pass', updatedAt: fresh })}\n`);
      return { ...deps(), now: () => now };
    };
    it('resubmits on the newest green when the previous nightly is not-run and it is 00:48', () => {
      behind = 41;
      putPrev('not-run');
      submit(at(0));
      const text = outs.join('');
      expect(text).not.toContain('skipped');
      expect(text).toContain(`target ${GREEN.slice(0, 7)} (last-green`);
    });
    it('still skips outside the window (12:48)', () => {
      behind = 41;
      putPrev('not-run');
      submit(at(12));
      expect(outs.join('')).toContain('skipped: target');
    });
    it('still skips in the window when the previous nightly did not end not-run', () => {
      behind = 41;
      putPrev('pass');
      submit(at(0));
      expect(outs.join('')).toContain('skipped: target');
    });
  });
});
