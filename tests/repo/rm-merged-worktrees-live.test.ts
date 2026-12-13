import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const RM = join(process.cwd(), 'tools/ci/rm-merged-worktrees.sh');

function age(p: string): void {
  const old = new Date(Date.now() - 8 * 3600 * 1000);
  for (const n of readdirSync(p)) {
    const f = join(p, n);
    if (statSync(f).isDirectory()) age(f);
    utimesSync(f, old, old);
  }
  utimesSync(p, old, old);
}

describe('rm-merged-worktrees keeps live and young locked worktrees', () => {
  it('keeps a live-probed or young 0-ahead worktree, removes an old unprobed one', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'rmlive-'));
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { timeout: 60_000, cwd, encoding: 'utf8' });
    try {
      mkdirSync(wt, { recursive: true });
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
      for (const n of ['agent-live', 'agent-young', 'agent-old']) {
        git(repo, 'worktree', 'add', '-q', '-b', n, join(wt, n), 'main');
        git(repo, 'worktree', 'lock', '--reason', `x (pid ${String(process.pid)})`, join(wt, n));
      }
      for (const n of ['agent-live', 'agent-old']) age(join(wt, n));
      const run = (extra: Record<string, string>): string =>
        execFileSync('sh', [RM, '--apply', repo], { timeout: 60_000, encoding: 'utf8', env: { ...hermetic(process.env), ...extra } });
      // fake probe: only agent-live has a live process
      run({ DISK_GUARD_LIVE_CMD: 'case "$1" in *agent-live) exit 0;; *) exit 1;; esac' });
      expect(existsSync(join(wt, 'agent-live'))).toBe(true);
      expect(existsSync(join(wt, 'agent-young'))).toBe(true);
      expect(existsSync(join(wt, 'agent-old'))).toBe(false);
      // without a live process, the old one is reclaimed; the young one stays
      run({ DISK_GUARD_LIVE_CMD: 'exit 1' });
      expect(existsSync(join(wt, 'agent-live'))).toBe(false);
      expect(existsSync(join(wt, 'agent-young'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
