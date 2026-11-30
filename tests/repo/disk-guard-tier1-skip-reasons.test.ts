import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

describe('disk-guard tier 1 skip reasons', () => {
  it('prints one skip line per merged worktree it keeps (not idle, dirty) and none for the one it removes', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgs-'));
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
    try {
      mkdirSync(wt, { recursive: true });
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
      const old = new Date(Date.now() - 600 * 60_000);
      const age = (q: string): void => {
        utimesSync(q, old, old);
        for (const e of readdirSync(q, { withFileTypes: true })) if (e.isDirectory()) age(join(q, e.name)); else utimesSync(join(q, e.name), old, old);
      };
      const mk = (name: string): string => {
        const p = join(wt, name);
        git(repo, 'worktree', 'add', '-q', '-b', name, p, 'main');
        return p;
      };
      const dirty = mk('wt-dirty');
      writeFileSync(join(dirty, 'u.txt'), 'x');
      const gone = mk('wt-gone');
      const fresh = mk('wt-fresh'); // touched just now: not idle for IDLE_MIN=60
      age(dirty);
      age(gone);
      writeFileSync(join(dir, 'free.txt'), '10\n');
      const run = (idleMin: string): string => execFileSync('bash', [SCRIPT, 'dry'], {
        encoding: 'utf8',
        env: {
          ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
          T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', T7_GB: '0', IDLE_MIN: idleMin, FLOOR_GB: '0',
        },
      });
      // idle passes (IDLE_MIN=0, files backdated): the dirty one stays with a reason, the clean one is removed silently
      const out = run('0');
      expect(out).toContain(`skip dirty: ${dirty}`);
      expect(out).not.toMatch(/skip [a-z ]+: .*wt-gone/);
      expect(out).toContain(`would: git worktree remove ${gone} (wt-gone)`);
      // a worktree whose HEAD reflog entry is fresh is not idle for 60 min
      expect(run('60')).toContain(`skip not idle: ${fresh}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);
});
