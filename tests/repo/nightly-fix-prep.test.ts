import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fix, type FixDeps } from '../../tools/ci/nightly-fix';
import { prepOnlyFailure } from '../../tools/ci/nightly-fix-prep';
import { calls, deps, dir, status, useHarness, writeRed } from './nightly-fix-harness';

const wrap = (over: (line: string) => { code: number; stdout?: string; stderr?: string; timedOut?: boolean } | undefined): FixDeps => {
  const d = deps();
  return {
    ...d,
    run: (cmd, args, cwd, env, timeout) => {
      const r = over([cmd, ...args].join(' '));
      if (r) {
        calls.push([cmd, ...args].join(' '));
        return { stdout: '', stderr: '', ...r };
      }
      return d.run(cmd, args, cwd, env, timeout);
    },
  };
};

describe('nightly-fix prep failure reason', () => {
  useHarness();
  it('names git worktree add, its exit and last output lines', () => {
    writeRed();
    fix(wrap((l) => (l.startsWith('git worktree add') ? { code: 128, stderr: 'a\nb\nfatal: already exists' } : undefined)), false, {});
    const b = status().blockers.join(' ');
    expect(b).toContain('could not prepare the fix worktree: git worktree add exit 128');
    expect(b).toContain('b | fatal: already exists');
    expect(b).toContain('a | b | fatal: already exists'); // the full output is kept, not just the last 2 lines
  });
  it('keeps the root cause above a trailing boilerplate line, in the status and the log', () => {
    writeRed();
    const out: string[] = [];
    const d = wrap((l) => (l.includes('pnpm install') ? { code: 1, stderr: 'ENOSPC: no space left on device, write\nmore\nlines\nof\nnoise\nELIFECYCLE Command failed' } : undefined));
    fix({ ...d, out: (s) => { out.push(s); d.out(s); } }, false, {});
    expect(status().blockers.join(' ')).toContain('ENOSPC: no space left on device');
    expect(out.join('')).toContain('ENOSPC: no space left on device');
  });
  it('a silent git worktree add failure (no output at all, both attempts) still names step and exit', () => {
    writeRed();
    fix(wrap((l) => (l.startsWith('git worktree add') ? { code: 1 } : undefined)), false, {});
    const b = status().blockers;
    expect(b).toHaveLength(1);
    expect(b[0]).toMatch(/^could not prepare the fix worktree: git worktree add exit 1$/);
  });
  it('a silent pnpm install failure is never an empty reason', () => {
    writeRed();
    fix(wrap((l) => (l.includes('pnpm install') ? { code: 2 } : undefined)), false, {});
    expect(status().blockers).toEqual(['could not prepare the fix worktree: pnpm install exit 2']);
  });
  it('retries install once and names it when both fail', () => {
    writeRed();
    fix(wrap((l) => (l.includes('pnpm install') ? { code: 1, stderr: 'ERR_PNPM_X' } : undefined)), false, {});
    expect(calls.filter((c) => c.includes('pnpm install'))).toHaveLength(2);
    expect(status().blockers.join(' ')).toContain('pnpm install exit 1: ERR_PNPM_X');
  });
  it('a failed install wipes a half-written node_modules before its one retry', () => {
    writeRed();
    const d = deps();
    let n = 0;
    let leftover: boolean | undefined;
    fix({
      ...d,
      run: (cmd, args, cwd, env, timeout) => {
        if (![cmd, ...args].join(' ').includes('pnpm install')) return d.run(cmd, args, cwd, env, timeout);
        n += 1;
        if (n === 1) {
          mkdirSync(join(cwd, 'node_modules'), { recursive: true });
          writeFileSync(join(cwd, 'node_modules', 'half'), 'x');
          return { code: 1, stdout: '', stderr: 'ENOSPC' };
        }
        leftover = existsSync(join(cwd, 'node_modules', 'half'));
        return { code: 0, stdout: '', stderr: '' };
      },
    }, false, {});
    expect(n).toBeGreaterThanOrEqual(2);
    expect(leftover).toBe(false);
  });
  it('a flaky install that passes on the retry does not block', () => {
    writeRed();
    let n = 0;
    fix(wrap((l) => (l.includes('pnpm install') && ++n === 1 ? { code: 1 } : undefined)), false, {});
    expect(status().blockers.join(' ')).not.toContain('could not prepare');
  });
  it('an install timeout is named and not retried', () => {
    writeRed();
    fix(wrap((l) => (l.includes('pnpm install') ? { code: 1, timedOut: true } : undefined)), false, {});
    expect(calls.filter((c) => c.includes('pnpm install'))).toHaveLength(1);
    expect(status().blockers.join(' ')).toContain('pnpm install timed out');
  });
  it('frees its own branch held by a left-over worktree at another path and retries the add', () => {
    writeRed();
    let adds = 0;
    fix(
      wrap((l) => {
        if (l.startsWith('git worktree add -B')) return ++adds === 1 ? { code: 128, stderr: "fatal: 'nightly-fix/x' is already used by worktree at '/old/place'" } : { code: 0 };
        if (l.startsWith('git worktree list')) return { code: 0, stdout: 'worktree /repo\nbranch refs/heads/main\n\nworktree /old/place\nbranch refs/heads/nightly-fix/2026-11-20\n' };
        return undefined;
      }),
      false,
      {},
    );
    expect(adds).toBe(2);
    expect(calls).toContain('git worktree remove --force --force /old/place');
    expect(status().blockers.join(' ')).not.toContain('could not prepare');
  });
  const df = (gb: number): { code: number; stdout: string } => ({ code: 0, stdout: `Filesystem 1024-blocks Used Available Capacity Mounted\n/dev/x 1 1 ${String(Math.round(gb * 1048576))} 90% /\n` });
  it('blocked: disk when free space stays under the floor after the disk guard', () => {
    writeRed();
    fix(wrap((l) => (l.startsWith('df ') ? df(12) : l.startsWith('bash tools/ci/disk-guard.sh') ? { code: 0 } : undefined)), false, {});
    expect(calls).toContain('bash tools/ci/disk-guard.sh go');
    expect(calls.some((c) => c.startsWith('git worktree add'))).toBe(false);
    const b = status().blockers.join(' ');
    expect(b).toContain('blocked: disk');
    expect(b).not.toContain('could not prepare');
  });
  it('proceeds when the disk guard frees enough space', () => {
    writeRed();
    let n = 0;
    fix(wrap((l) => (l.startsWith('df ') ? df(++n === 1 ? 12 : 40) : undefined)), false, {});
    expect(calls.some((c) => c.startsWith('git worktree add'))).toBe(true);
    expect(status().blockers.join(' ')).not.toContain('blocked: disk');
  });
  it('removes a locked fix worktree (double --force)', () => {
    writeRed();
    fix(deps(), false, {});
    expect(calls.some((c) => c.startsWith('git worktree remove --force --force'))).toBe(true);
  });
  it('reuses an existing fix worktree (reset onto the tested commit) instead of remove + add', () => {
    writeRed();
    const wt = join(dir, 'repo', '.scratch', 'nightly-fix-wt');
    mkdirSync(wt, { recursive: true });
    writeFileSync(join(wt, '.git'), 'gitdir: elsewhere\n');
    fix(deps(), false, {});
    expect(calls.some((c) => c.startsWith('git checkout -f -B nightly-fix/'))).toBe(true);
    expect(calls.some((c) => c.startsWith('git worktree add -B nightly-fix/'))).toBe(false);
    expect(status().blockers.join(' ')).not.toContain('could not prepare');
  });
  it('falls back to remove + add when the reset of the old worktree fails', () => {
    writeRed();
    const wt = join(dir, 'repo', '.scratch', 'nightly-fix-wt');
    mkdirSync(wt, { recursive: true });
    writeFileSync(join(wt, '.git'), 'gitdir: elsewhere\n');
    fix(wrap((l) => (l.startsWith('git reset --hard') ? { code: 128 } : undefined)), false, {});
    expect(calls.some((c) => c.startsWith('git worktree add -B nightly-fix/'))).toBe(true);
  });
});

describe('prepOnlyFailure', () => {
  const base = { pushed: false, results: [] as never[], blockers: ['could not prepare the fix worktree: x'] };
  it('true for a prep-only status (either accepted prefix, also mixed)', () => {
    expect(prepOnlyFailure(base)).toBe(true);
    expect(prepOnlyFailure({ ...base, blockers: ['blocked: disk 12 GB'] })).toBe(true);
    expect(prepOnlyFailure({ ...base, blockers: ['blocked: disk 12 GB', 'could not prepare the fix worktree: y'] })).toBe(true);
  });
  it('false when pushed, when a round ran, with no blockers, or with any other blocker', () => {
    expect(prepOnlyFailure({ ...base, pushed: true })).toBe(false);
    expect(prepOnlyFailure({ ...base, results: [{}] as never[] })).toBe(false);
    expect(prepOnlyFailure({ ...base, blockers: [] })).toBe(false);
    expect(prepOnlyFailure({ ...base, blockers: [...base.blockers, 'claude failed'] })).toBe(false);
    expect(prepOnlyFailure({ ...base, blockers: ['claude failed'] })).toBe(false);
  });
});
