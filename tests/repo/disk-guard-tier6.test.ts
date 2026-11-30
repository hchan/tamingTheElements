import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');
const DIRS = ['.scratch/remote-e2e', '.scratch/pc-shots', '.scratch/headless-shots', 'playwright-report', 'test-results'];

describe('disk-guard tier 6 (e2e scratch of merged agent worktrees)', () => {
  it('clears fetched e2e output only in merged, unlocked agent-* worktrees', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dg6-'));
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
    const run = (mode: string): string => {
      writeFileSync(join(dir, 'free.txt'), '10\n');
      return execFileSync('bash', [SCRIPT, mode], {
        encoding: 'utf8',
        env: {
          ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
          T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '50', IDLE_MIN: '0',
        },
      });
    };
    try {
      mkdirSync(wt, { recursive: true });
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
      const mk = (name: string, commit: boolean): string => {
        const p = join(wt, name);
        git(repo, 'worktree', 'add', '-q', '-b', name, p, 'main');
        if (commit) {
          writeFileSync(join(p, 'f.txt'), name);
          git(p, 'add', 'f.txt');
          git(p, 'commit', '-q', '-m', name);
        }
        for (const d of DIRS) {
          mkdirSync(join(p, d), { recursive: true });
          writeFileSync(join(p, d, 'x'), 'x');
        }
        writeFileSync(join(p, '.scratch', 'keep.txt'), 'k');
        return p;
      };
      const merged = mk('agent-merged', true);
      git(repo, 'merge', '-q', '--no-ff', '-m', 'merge', 'agent-merged');
      const unmerged = mk('agent-unmerged', true);
      const lockedLive = mk('agent-live', false);
      git(repo, 'worktree', 'lock', '--reason', `claude agent x (pid ${String(process.pid)})`, lockedLive);
      const gpu = mk('gpu-job-server', false);
      expect(run('dry')).toContain('would: rm -rf');
      expect(existsSync(join(merged, 'test-results'))).toBe(true);
      const out = run('go');
      for (const d of DIRS) expect(existsSync(join(merged, d))).toBe(false);
      expect(out).toMatch(/done: rm -rf .*agent-merged\/\.scratch\/remote-e2e \(\d/);
      expect(existsSync(join(merged, '.scratch', 'keep.txt'))).toBe(true);
      for (const p of [unmerged, lockedLive, gpu]) for (const d of DIRS) expect(existsSync(join(p, d))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);
});
