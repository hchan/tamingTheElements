import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

describe('disk-guard trend log line', () => {
  it('formats ISO time, free GB, percent used and worktrees removed', () => {
    const out = execFileSync('bash', [SCRIPT, 'line'], {
      encoding: 'utf8', timeout: 60_000,
      env: { ...hermetic(process.env), NOW_ISO: '2026-11-29T01:02:03Z', FREE_GB: '87', USED_PCT: '91', REMOVED: '3' },
    });
    expect(out).toBe('2026-11-29T01:02:03Z free=87G used=91% worktrees_removed=3\n');
  });

  it('appends one line per run to DISK_GUARD_LOG', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dg-'));
    const log = join(dir, 'sub', 'dg.log');
    try {
      // T1_GB=0 keeps the run on the "disk ok" path so nothing is removed.
      execFileSync('bash', [SCRIPT, 'dry'], { encoding: 'utf8', timeout: 60_000, env: { ...hermetic(process.env), T1_GB: '0', HOME: dir, DISK_GUARD_LOG: log } });
      const lines = readFileSync(log, 'utf8').trim().split('\n');
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ free=\d+G used=\d+% worktrees_removed=0$/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('warns once on stderr when the trend log is not writable, exit code unchanged', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dg-'));
    const ro = join(dir, 'ro');
    mkdirSync(ro);
    chmodSync(ro, 0o555);
    const log = join(ro, 'dg.log');
    try {
      const r = spawnSync('bash', [SCRIPT, 'dry'], { encoding: 'utf8', timeout: 60_000, env: { ...hermetic(process.env), T1_GB: '0', HOME: dir, DISK_GUARD_LOG: log } });
      expect(r.status).toBe(0);
      expect(r.stderr.split('\n').filter((l) => l === `disk-guard: trend log not written: ${log}`)).toHaveLength(1);
    } finally {
      chmodSync(ro, 0o755);
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('disk-guard tick wrapper', () => {
  const TICK = join(process.cwd(), 'tools/ci/disk-guard-tick.sh');

  it('is executable and passes the mode through to disk-guard.sh', () => {
    expect(statSync(TICK).mode & 0o100).toBe(0o100);
    const out = execFileSync('sh', [TICK, 'line'], {
      encoding: 'utf8', timeout: 60_000,
      env: { ...hermetic(process.env), NOW_ISO: 'T', FREE_GB: '5', USED_PCT: '9', REMOVED: '0' },
    });
    expect(out).toBe('T free=5G used=9% worktrees_removed=0\n');
  });

  it('defaults to mode go with tier 1 derived from the volume (120 GB only if df fails)', () => {
    const src = readFileSync(TICK, 'utf8');
    expect(src).toContain('T1_GB=${T1_GB:-${T1_DERIVED:-120}}');
    expect(src).toContain('"${1:-go}"');
  });
});

describe('disk-guard failure reasons', () => {
  const run = (...cmd: string[]) =>
    execFileSync('bash', [SCRIPT, 'try', ...cmd], { encoding: 'utf8', timeout: 60_000, env: { ...hermetic(process.env), DISK_GUARD_LOG: '/dev/null' } });

  it('prints the error text and exit code instead of a bare FAILED', () => {
    const out = run('git worktree remove /x', 'sh', '-c', 'echo "fatal: cannot remove a locked working tree" >&2; exit 128');
    expect(out).toContain('FAILED: git worktree remove /x (exit 128): fatal: cannot remove a locked working tree\n');
  });

  it('logs only the first stderr line and counts worktree-remove failures by reason', () => {
    const out = run('git worktree remove /w (b)', 'sh', '-c', 'echo "fatal: \'/w\' contains modified files" >&2; echo "second line" >&2; exit 128');
    expect(out).toContain("FAILED: git worktree remove /w (b) (exit 128): fatal: '/w' contains modified files\n");
    expect(out).not.toContain('second line');
    expect(out).toContain('worktree remove failures by reason:\n  1 x fatal: PATH contains modified files\n');
  });

  it('says so when the command gave no error text, and still prints done on success', () => {
    expect(run('rm x', 'sh', '-c', 'exit 1')).toContain('(exit 1): no error text');
    expect(run('ok', 'true')).toBe('done: ok\n');
  });
});

describe('coordinator tick points at the in-repo disk guard', () => {
  it('coordinator-loop.md calls tools/ci/disk-guard-tick.sh and not the claudetmp copy', () => {
    const doc = readFileSync(join(process.cwd(), '.claude/rules/coordinator-loop.md'), 'utf8');
    expect(doc).toContain('sh tools/ci/disk-guard-tick.sh');
    expect(doc).not.toMatch(/run[^.\n]*~\/claudetmp\/disk-guard\.sh/);
  });
});

describe('disk-guard locked worktrees', () => {
  const state = (reason: string) =>
    execFileSync('bash', [SCRIPT, 'lockstate', reason], { encoding: 'utf8', timeout: 60_000, env: { ...hermetic(process.env), DISK_GUARD_LOG: '/dev/null' } }).trim();

  it('treats an unlocked worktree as none', () => {
    expect(state('')).toBe('none');
  });

  it('treats a lock whose pid is dead as stale (unlock before remove)', () => {
    expect(state('claude agent agent-x (pid 2147483000 start Fri Nov 27 17:13:45 2026)')).toBe('stale');
  });

  it('treats a lock whose pid is alive as live (skip and log)', () => {
    expect(state(`claude agent agent-x (pid ${String(process.pid)} start now)`)).toBe('live');
  });

  it('tier 1 unlocks stale locks and skips live ones', () => {
    const src = readFileSync(SCRIPT, 'utf8');
    expect(src).toContain('worktree unlock');
    expect(src).toContain('skip locked worktree');
  });
});
