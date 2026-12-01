import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

// The nightly precheck runs gate:commit from <repo>/.scratch/nightly-wt, so fixture paths contain "nightly-wt".
describe('disk-guard protection is matched below the repo, not on ancestors', () => {
  it('still clears a merged agent worktree when HOME sits under a dir named nightly-wt', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const outer = mkdtempSync(join(process.cwd(), '.scratch', 'nightly-wt-dg-'));
    const dir = join(outer, 'home');
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
    try {
      mkdirSync(wt, { recursive: true });
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
      const p = join(wt, 'agent-merged');
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-merged', p, 'main');
      writeFileSync(join(p, 'f.txt'), 'f');
      git(p, 'add', 'f.txt');
      git(p, 'commit', '-q', '-m', 'f');
      git(repo, 'merge', '-q', '--no-ff', '-m', 'merge', 'agent-merged');
      mkdirSync(join(p, 'test-results'), { recursive: true });
      writeFileSync(join(p, 'test-results', 'x'), 'x');
      writeFileSync(join(dir, 'free.txt'), '10\n');
      const out = execFileSync('bash', [SCRIPT, 'go'], {
        encoding: 'utf8',
        env: {
          ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
          T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '50', IDLE_MIN: '0',
        },
      });
      expect(out).not.toContain('skip protected');
      expect(existsSync(join(p, 'test-results'))).toBe(false);
    } finally {
      rmSync(outer, { recursive: true, force: true });
    }
  }, 60000);
});
