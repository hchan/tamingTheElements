import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const ROOT = process.cwd();

describe('DISK_GUARD_DRY_RUN never prunes', () => {
  it('disk-guard.sh go and rm-merged-worktrees.sh --apply keep every worktree and branch in a fixture repo', () => {
    mkdirSync(join(ROOT, '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(ROOT, '.scratch', 'dgdry-'));
    const repo = join(dir, 'tamingTheElements');
    const git = (...a: string[]): string =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: repo, encoding: 'utf8' });
    try {
      mkdirSync(repo, { recursive: true });
      git('init', '-q', '-b', 'main');
      git('commit', '-q', '--allow-empty', '-m', 'base');
      git('worktree', 'add', '-q', '-b', 'agent-m', join(repo, '.claude', 'worktrees', 'agent-m'), 'main');
      const state = (): string => git('worktree', 'list') + git('branch', '--list');
      const before = state();
      const env = { ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_DRY_RUN: '1' };
      execFileSync('bash', [join(ROOT, 'tools/ci/disk-guard.sh'), 'go'], { env, encoding: 'utf8' });
      execFileSync('sh', [join(ROOT, 'tools/ci/rm-merged-worktrees.sh'), '--apply', repo], { env, encoding: 'utf8' });
      expect(state()).toBe(before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('every disk-guard-*.test.ts that spawns a script isolates HOME/repo or sets DISK_GUARD_DRY_RUN', () => {
    const dir = join(ROOT, 'tests/repo');
    const bad = readdirSync(dir)
      .filter((f) => /^disk-guard-.*\.test\.ts$/.test(f) && f !== 'disk-guard-dry-run-env.test.ts')
      .filter((f) => {
        const s = readFileSync(join(dir, f), 'utf8');
        return /execFileSync|spawnSync|execSync/.test(s) && !/DISK_GUARD_DRY_RUN|HOME:|DISK_GUARD_REPO/.test(s);
      });
    expect(bad).toEqual([]);
  });
});
