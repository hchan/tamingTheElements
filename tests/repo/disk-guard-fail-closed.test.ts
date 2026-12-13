import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';
import { scratchGit } from './scratch-git-testkit';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

describe('disk-guard fails closed', () => {
  it('skips a worktree whose gitdir is broken and does not remove a non-idle one under a non-numeric IDLE_MIN', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgf-'));
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string => scratchGit(cwd)(...a);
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
      const broken = mk('wt-broken');
      const fresh = mk('wt-fresh');
      writeFileSync(join(broken, '.git'), `gitdir: ${join(dir, 'nowhere')}\n`);
      age(broken);
      writeFileSync(join(dir, 'free.txt'), '10\n');
      const run = (idleMin: string): string => execFileSync('bash', [SCRIPT, 'dry'], {
        encoding: 'utf8',
        timeout: 120_000,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
          T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', T7_GB: '0', IDLE_MIN: idleMin, FLOOR_GB: '0',
        },
      });
      const out = run('0');
      expect(out).not.toContain(`would: git worktree remove ${broken}`);
      expect(out).toMatch(new RegExp(`skip [a-z ]+: ${broken}`));
      // non-numeric IDLE_MIN falls back to 60: the fresh worktree is not idle, so it stays
      const bad = run('abc');
      expect(bad).not.toContain(`would: git worktree remove ${fresh}`);
      expect(bad).toContain(`skip not idle: ${fresh}`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
