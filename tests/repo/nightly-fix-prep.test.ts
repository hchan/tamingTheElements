import { describe, expect, it } from 'vitest';
import { fix, type FixDeps } from '../../tools/ci/nightly-fix';
import { calls, deps, status, useHarness, writeRed } from './nightly-fix-harness';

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
    expect(b).not.toContain('a |');
  });
  it('retries install once and names it when both fail', () => {
    writeRed();
    fix(wrap((l) => (l.includes('pnpm install') ? { code: 1, stderr: 'ERR_PNPM_X' } : undefined)), false, {});
    expect(calls.filter((c) => c.includes('pnpm install'))).toHaveLength(2);
    expect(status().blockers.join(' ')).toContain('pnpm install exit 1: ERR_PNPM_X');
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
});
