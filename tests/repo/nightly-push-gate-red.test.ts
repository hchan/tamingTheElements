/** D2: the 02:00 push refuses on an open, non-flaky PC gate red (ledger) whose sha is in the push range. Real git, fake gate/gh. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PUSH_EXEMPT_RED_CLASSES, pcGateRedBlockers } from '../../tools/ci/nightly-pc-gate';
import { NIGHTLY_WT_REL, gateRedNote, pushCleanNight, readPushStatus, type PushDeps } from '../../tools/ci/nightly-push';
import { finishStatus, pendingStatus } from '../../tools/ci/nightly-status';
import { LEDGER_FILE, upsert } from '../../tools/ci/pc-run-ledger';
import type { PcRun } from '../../tools/ci/pc-run';

const IDENT = ['-c', 'user.name=T', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false'];
const START = new Date(2026, 10, 30, 1, 0, 0);

describe('nightly push and open PC gate reds', () => {
  let root: string;
  let origin: string;
  let clone: string;
  let statusDir: string;
  const env = (): Record<string, string> => ({ PATH: process.env.PATH ?? '', HOME: root, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' });
  const git = (cwd: string, ...a: string[]): string => execFileSync('git', [...IDENT, ...a], { timeout: 60_000, cwd, env: env(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = (file: string): string => {
    writeFileSync(join(clone, file), `${file}\n`);
    git(clone, 'add', file);
    git(clone, 'commit', '-q', '-m', file);
    return git(clone, 'rev-parse', 'HEAD');
  };
  const deps = (): PushDeps => ({
    env: env(), repo: clone, statusDir, now: () => START, out: () => undefined,
    run: (cmd, args, cwd, e) => {
      if (cmd === 'gh') return { code: 0, stdout: '', stderr: '' };
      if (cmd === 'corepack') return { code: 0, stdout: '', stderr: '' };
      try {
        return { code: 0, stdout: execFileSync(cmd, args, { timeout: 120_000, cwd, env: e, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), stderr: '' };
      } catch (err) {
        const x = err as { status?: number; stdout?: string; stderr?: string };
        return { code: x.status ?? 1, stdout: x.stdout ?? '', stderr: x.stderr ?? '' };
      }
    },
  });
  const night = (sha: string) => finishStatus(pendingStatus(sha, 'raw-1', START.toISOString()), 0, { passed: 3, failed: [], flaky: [] }, [], START.toISOString(), 'PC');
  const row = (sha: string, verdict: PcRun['verdict'], extra: Partial<PcRun> = {}): PcRun => ({
    runId: `job-${sha.slice(0, 7)}-${verdict}`, kind: 'gate', sha, lastGreenSha: null, suspect: { from: null, to: sha, count: 1 }, machine: 'pc', verdict, code: verdict === 'ok' ? 0 : 1,
    failing: [], logPath: null, stage: null, next: 'none', finishedAt: START.toISOString(), ...extra,
  });
  const originMain = (): string => git(origin, 'rev-parse', 'refs/heads/main');

  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    root = mkdtempSync(join(resolve('.scratch'), 'push-gate-red-'));
    origin = join(root, 'origin.git');
    clone = join(root, 'clone');
    statusDir = join(root, 'status');
    git(root, 'init', '-q', '--bare', '-b', 'main', origin);
    git(root, 'clone', '-q', origin, clone);
    git(clone, 'checkout', '-q', '-B', 'main');
    commit('base.txt');
    git(clone, 'push', '-q', 'origin', 'main');
    git(clone, 'worktree', 'add', '-q', '--detach', join(clone, NIGHTLY_WT_REL), 'HEAD');
  });
  afterEach(() => { rmSync(root, { recursive: true, force: true }); });

  it('open non-flaky red in the push range: not pushed, reason names the sha', () => {
    const red = commit('red.txt');
    const t = commit('tested.txt');
    upsert(join(statusDir, LEDGER_FILE), row(red, 'red'));
    pushCleanNight(deps(), night(t), START.getTime());
    expect(originMain()).not.toBe(t);
    const st = readPushStatus(statusDir);
    expect(st?.pushed).toBe(false);
    expect(st?.reason).toContain(red.slice(0, 7));
  });

  it('no ledger, a red outside the range, a resolved red, a later green or an unrelated sha: still pushes', () => {
    const t = commit('tested.txt');
    pushCleanNight(deps(), night(t), START.getTime());
    expect(originMain()).toBe(t);
    const isAnc = (a: string, b: string): boolean => a === 'old' && (b === 't' || b === 'origin/main');
    expect(pcGateRedBlockers([row('old', 'red')], 't', isAnc)).toEqual([]); // already on origin
    expect(pcGateRedBlockers([row('x', 'red')], 't', isAnc)).toEqual([]); // not in range
    expect(pcGateRedBlockers([row('t', 'red', { resolvedBy: 'job-9' })], 't', isAnc)).toEqual([]);
    expect(pcGateRedBlockers([row('t', 'red')], 't', () => false)).toHaveLength(1);
    expect(pcGateRedBlockers([row('t', 'red'), row('g', 'ok')], 't', (a, b) => (a === 't' && b === 'g') || (a === 'g' && b === 't'))).toEqual([]);
  });

  it('Mac gate rows neither block nor clear; a row without machine still counts', () => {
    expect(pcGateRedBlockers([row('t', 'red', { machine: 'mac' })], 't', () => false)).toEqual([]);
    const pcRed = row('t', 'red');
    expect(pcGateRedBlockers([pcRed, row('g', 'ok', { machine: 'mac' })], 't', (a, b) => (a === 't' && b === 'g') || (a === 'g' && b === 't'))).toHaveLength(1);
    const legacy = { kind: 'gate', verdict: 'red', sha: 't', runId: 'old' };
    expect(pcGateRedBlockers([legacy], 't', () => false)).toHaveLength(1);
  });

  it('a flaky red is exempt (named constant); a non-flaky red on the same sha is not', () => {
    expect(PUSH_EXEMPT_RED_CLASSES).toContain('flaky');
    expect(pcGateRedBlockers([row('t', 'red')], 't', () => false, new Set(['t']))).toEqual([]);
    expect(pcGateRedBlockers([row('t', 'red')], 't', () => false, new Set(['u']))).toHaveLength(1);
  });

  it('a flaky PC red still pushes and the status carries a not-blocking note', () => {
    const t = commit('tested.txt');
    mkdirSync(statusDir, { recursive: true });
    writeFileSync(join(statusDir, 'pc-gate-status.json'), JSON.stringify({ state: 'red', sha: t, redClass: { verdict: 'flaky' } }));
    pushCleanNight(deps(), night(t), START.getTime());
    expect(originMain()).toBe(t);
    expect(readPushStatus(statusDir)?.gateNote).toBe(`PC gate red class flaky, frozen at ${t.slice(0, 7)}: not blocking`);
  });

  it('gateRedNote: flaky and out-of-range reds are noted, a blocking or absent red is not', () => {
    const anc = (a: string, b: string): boolean => a === 'old' && b === 'origin/main';
    expect(gateRedNote({ state: 'red', sha: 'abcdef123', redClass: { verdict: 'flaky' } }, 't', anc)).toBe('PC gate red class flaky, frozen at abcdef1: not blocking');
    expect(gateRedNote({ state: 'red', sha: 'old', redClass: { verdict: 'real' } }, 't', anc)).toBe('PC gate red class real, frozen at old, out of push range: not blocking');
    expect(gateRedNote({ state: 'red', sha: 't', redClass: { verdict: 'real' } }, 't', anc)).toBeUndefined();
    expect(gateRedNote({ state: 'pass', sha: 't' }, 't', anc)).toBeUndefined();
    expect(gateRedNote(undefined, 't', anc)).toBeUndefined();
  });
});
