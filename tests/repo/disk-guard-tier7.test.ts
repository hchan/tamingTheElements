import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

describe('disk-guard tier 7 (harder reclaim)', () => {
  it('empties Trash and old logs under the floor, keeps dev.tte logs, and skips brew/docker with an overridden HOME', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dg7-'));
    const repo = join(dir, 'tamingTheElements');
    try {
      mkdirSync(join(repo, '.claude', 'worktrees'), { recursive: true });
      const git = (...a: string[]): string => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: repo, encoding: 'utf8' });
      git('init', '-q', '-b', 'main');
      git('commit', '-q', '--allow-empty', '-m', 'base');
      mkdirSync(join(dir, '.Trash'), { recursive: true });
      writeFileSync(join(dir, '.Trash', 'junk.bin'), 'x');
      mkdirSync(join(dir, 'Library', 'Logs'), { recursive: true });
      writeFileSync(join(dir, 'Library', 'Logs', 'old.log'), 'x');
      writeFileSync(join(dir, 'Library', 'Logs', 'dev.tte.keep.log'), 'x');
      execFileSync('touch', ['-t', '202001010000', join(dir, 'Library', 'Logs', 'old.log'), join(dir, 'Library', 'Logs', 'dev.tte.keep.log')]);
      writeFileSync(join(dir, 'free.txt'), '10\n');
      const out = execFileSync('bash', [SCRIPT, 'go'], {
        encoding: 'utf8',
        env: { ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
          T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', T7_GB: '50', IDLE_MIN: '0' },
      });
      expect(out, 'tier 7 should run').toContain('== tier 7');
      expect(existsSync(join(dir, '.Trash', 'junk.bin'))).toBe(false);
      expect(existsSync(join(dir, 'Library', 'Logs', 'old.log'))).toBe(false);
      expect(existsSync(join(dir, 'Library', 'Logs', 'dev.tte.keep.log'))).toBe(true);
      expect(out).not.toMatch(/brew cleanup|docker image prune/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
