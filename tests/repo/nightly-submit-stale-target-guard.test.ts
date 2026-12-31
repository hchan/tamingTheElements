import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
    const now = new Date(2026, 11, 6, 12, 5); // local noon: outside the nightly window
    const fresh = new Date(now.getTime() - 3_600_000).toISOString();
    writeFileSync(join(dir, 'gate', 'pc-gate-status.json'), JSON.stringify({ state: 'pass', sha: GREEN, lastGreenSha: GREEN, updatedAt: fresh }));
    writeFileSync(join(dir, 'gate', 'pc-gate-history.jsonl'), `${JSON.stringify({ sha: GREEN, state: 'pass', updatedAt: fresh })}\n`);
    expect(submit({ ...deps(), now: () => now })).toBe(0);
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
    it('out of window: skips visibly and writes a not-run status with the stale reason (12:48)', () => {
      behind = 41;
      putPrev('pass');
      submit(at(12));
      expect(outs.join('')).toContain('skipped: target');
      const st = JSON.parse(readFileSync(join(dir, 'gate', 'nightly-status.json'), 'utf8')) as { state: string; reason: string };
      expect(st.state).toBe('not-run');
      expect(st.reason).toBe(`stale target ${GREEN.slice(0, 7)} 41 behind main`);
    });
    it('in window with a stale green and a previous pass: falls back to the tip', () => {
      behind = MAX_TARGET_BEHIND_COMMITS + 1;
      putPrev('pass');
      submit(at(0));
      const text = outs.join('');
      expect(text).toContain(`nightly: last green ${GREEN.slice(0, 7)} is ${String(behind)} behind main; window fallback to tip ${TIP.slice(0, 7)} (PC gate frozen 22:30-07:00)`);
      expect(text).toContain(`target ${TIP.slice(0, 7)} (tip`);
      expect(text).not.toContain('skipped');
    });
    it('the important tier (what the 23:00 nightly runs) also falls back to the tip in the window (missed night 2026-12-22)', () => {
      behind = MAX_TARGET_BEHIND_COMMITS + 1;
      putPrev('pass');
      submit(at(23), 'important');
      const text = outs.join('');
      expect(text).toContain(`window fallback to tip ${TIP.slice(0, 7)}`);
      expect(text).not.toContain('skipped');
    });
    it('in window with the green already tested and main ahead of it (within the limit): tests the tip instead of skipping (2026-12-30)', () => {
      behind = 29;
      putPrev('pass');
      submit(at(23), 'important');
      const text = outs.join('');
      expect(text).toContain(`nightly: ${GREEN.slice(0, 7)} already tested, main is ahead; window fallback to tip ${TIP.slice(0, 7)}`);
      expect(text).toContain(`target ${TIP.slice(0, 7)} (tip`);
    });
    it('out of window: the green already tested is still skipped', () => {
      behind = 29;
      putPrev('pass');
      submit(at(12), 'important');
      expect(outs.join('')).toContain(`skip, ${GREEN.slice(0, 7)} already tested`);
    });
    it('a retry after a stale-target skip uses the tip, not the stale green again', () => {
      behind = MAX_TARGET_BEHIND_COMMITS + 1;
      writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(notRunStatus(GREEN, '2026-12-16T06:00:00Z', '2026-12-16T06:00:10Z', null, `stale target ${GREEN.slice(0, 7)} 81 behind main`, '', 'important')));
      submit(at(0), 'important');
      expect(outs.join('')).toContain(`target ${TIP.slice(0, 7)} (tip`);
    });
  });
});
