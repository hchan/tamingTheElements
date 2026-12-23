import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { findBareRaw as findBare } from '../../.claude/hooks/bare-sleep-loop.mjs';

import { repoRoot as ROOT } from './helpers/repo-root';
const HELPER = join(ROOT, 'tools/ci/wait-until.sh');
const HELPER_REL = relative(ROOT, HELPER);
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/wait-until-'));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

/** Runs the helper under a hard spawnSync timeout so a regression fails instead of hanging the suite. */
function run(args: string[], opts: { cwd?: string; optIn?: boolean } = {}): { status: number | null; stderr: string; hung: boolean } {
  // Builders run this suite inside an agent worktree, where the helper refuses unless opted in.
  const env = { ...process.env, TTE_WAIT_UNTIL_OK: opts.optIn === false ? '' : '1' };
  const r = spawnSync('sh', [HELPER, ...args], { encoding: 'utf8', timeout: 15000, killSignal: 'SIGKILL', env, cwd: opts.cwd });
  return { status: r.status, stderr: r.stderr, hung: r.signal !== null };
}

describe('tools/ci/wait-until.sh', () => {
  it('exits 0 when the command succeeds at once', () => {
    expect(run(['--timeout', '5', '--interval', '1', '--', 'true']).status).toBe(0);
  });

  it('exits 124 with a one-line message naming the last probe exit code', () => {
    const r = run(['--timeout', '1', '--interval', '1', '--', 'false']);
    expect(r.status).toBe(124);
    expect(r.stderr.trim().split('\n')).toHaveLength(1);
    expect(r.stderr).toContain('timed out');
    expect(r.stderr).toContain('last probe exit 1');
  });

  it('succeeds when the command turns true during the wait (marker file, no wall-clock margin)', () => {
    const marker = join(scratch, 'marker');
    const probe = `if [ -f '${marker}' ]; then exit 0; fi; : > '${marker}'; exit 1`;
    const r = run(['--timeout', '10', '--interval', '1', '--', 'sh', '-c', probe]);
    expect(r.status).toBe(0);
    expect(existsSync(marker)).toBe(true);
  });

  it('kills a hanging probe at the timeout and returns 124', () => {
    const r = run(['--timeout', '2', '--interval', '1', '--', 'sleep', '60']);
    expect(r.hung).toBe(false);
    expect(r.status).toBe(124);
  });

  // The ps line of a live (non-zombie) process whose executable is `sleep` has the argv `sleep <secs>`.
  // pgrep -f also matched the shells whose command line merely contains the text, and zombies
  // (a Z entry is reaped by init, not a leak), which can linger on a runner without a reaping init.
  const liveSleeps = (secs: string): string | undefined => {
    const out = spawnSync('ps', ['-eo', 'pid=,ppid=,pgid=,stat=,comm=,args='], { encoding: 'utf8', timeout: 60_000 }).stdout;
    return out.split('\n').find((line) => {
      const [, stat = 'Z', comm = '', args = ''] = /^\s*\d+\s+\d+\s+\d+\s+(\S+)\s+(\S+)\s+(.*)$/.exec(line) ?? [];
      return !stat.startsWith('Z') && comm === 'sleep' && args.trim() === `sleep ${secs}`;
    });
  };

  it('kills a probe that spawned its own child: 124 and no leftover sleep', () => {
    // Unique duration per test process: a fixed "sleep 65" also matched sleeps of concurrent runs
    // (other worktrees, the PC gate), which made pgrep report a leak that was not ours.
    const secs = String(100000 + process.pid);
    const r = run(['--timeout', '2', '--', 'sh', '-c', `sh -c "sleep ${secs}; :"; :`]);
    expect(r.hung).toBe(false);
    expect(r.status).toBe(124);
    // SIGKILL is asynchronous: under load (PC gate) the group member can still be listed for a moment.
    // A real leak lives ~100000 s, so polling up to 5 s still fails on one.
    let left = liveSleeps(secs);
    for (let i = 0; i < 50 && left; i++) {
      left = liveSleeps(secs);
      if (left) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
    expect(left, 'leftover (pid ppid pgid stat comm args)').toBeUndefined();
  });

  describe('agent-worktree guard', () => {
    const fake = join(scratch, '.claude/worktrees/agent-x');
    mkdirSync(fake, { recursive: true });

    it('refuses with exit 3 and one stderr line inside an agent worktree', () => {
      const r = run(['--timeout', '5', '--', 'true'], { cwd: fake, optIn: false });
      expect(r.status).toBe(3);
      expect(r.stderr.trim().split('\n')).toHaveLength(1);
      expect(r.stderr).toContain('TTE_WAIT_UNTIL_OK=1');
    });

    it('runs inside an agent worktree when TTE_WAIT_UNTIL_OK=1', () => {
      expect(run(['--timeout', '5', '--', 'true'], { cwd: fake }).status).toBe(0);
    });

    it('runs normally outside any agent worktree without the opt-in', () => {
      expect(run(['--timeout', '5', '--', 'true'], { cwd: '/', optIn: false }).status).toBe(0);
    });
  });

  it('accepts leading-zero numbers', () => {
    expect(run(['--timeout', '09', '--interval', '01', '--', 'true']).status).toBe(0);
  });

  it.each([
    ['--timeout 0', ['--timeout', '0', '--', 'true']],
    ['--timeout 00', ['--timeout', '00', '--', 'true']],
    ['--timeout with no value', ['--timeout']],
    ['--interval with no value', ['--interval']],
    ['no command', ['--timeout', '1']],
    ['empty timeout', ['--timeout', '', '--', 'true']],
    ['empty interval', ['--interval', '', '--', 'true']],
    ['non-numeric timeout', ['--timeout', 'x', '--', 'true']],
    ['overflowing timeout', ['--timeout', '99999999999999999999', '--', 'true']],
    ['overflowing interval', ['--interval', '99999999999999999999', '--', 'true']],
  ])('rejects %s with exit 2 and never hangs', (_name, args) => {
    const r = run(args);
    expect(r.hung).toBe(false);
    expect(r.status).toBe(2);
  });

  it('documents the 1200 s default, 3600 s cap and 300 s interval cap', () => {
    const src = readFileSync(HELPER, 'utf8');
    expect(src).toContain('timeout=1200');
    expect(src).toContain('-gt 3600');
    expect(src).toContain('-gt 300');
  });
});

// The detector is shared with the PreToolUse hook .claude/hooks/reject-bare-sleep-loops.mjs.

describe('no bare wait loops in instructions', () => {
  const files = spawnSync('git', ['ls-files', '.claude', 'docs'], { encoding: 'utf8', cwd: ROOT, timeout: 60_000 })
    .stdout.split('\n')
    .filter((f) => /\.(md|sh|json)$/.test(f) && !f.startsWith('.claude/worktrees/') && f !== HELPER_REL);

  it('scans a non-trivial file set', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each([
    ['one-line until', 'until [ -f x ]; do sleep 5; done'],
    ['multi-line until', 'until [ -f x ]\ndo\n  sleep 5\ndone'],
    ['multi-line until, do after semicolon', 'until test -f x;\ndo\n  echo waiting\n  sleep 5\ndone'],
    ['while form', 'while ! test -f x; do sleep 2; done'],
    ['multi-line while', 'while ! test -f x\ndo\n  sleep 2\ndone'],
  ])('detector flags %s', (_n, text) => {
    expect(findBare(text)).toBe(true);
  });

  it('detector accepts the helper and prose', () => {
    expect(findBare('sh tools/ci/wait-until.sh --timeout 60 -- test -f x')).toBe(false);
    expect(findBare('Never write a bare shell `until` loop that sleeps.')).toBe(false);
  });

  it('file scan still flags a loop between apostrophes in markdown', () => {
    const md = "Don't do this:\n\n```sh\nuntil [ -f x ]; do sleep 5; done\n```\n\nIt's bad.\n";
    expect(findBare(md)).toBe(true);
  });

  it('has no bare until/while sleep loop in .claude/** or docs/**', () => {
    const bad = files.filter((f) => findBare(readFileSync(join(ROOT, f), 'utf8')));
    expect(bad, 'use tools/ci/wait-until.sh').toEqual([]);
  });
});
