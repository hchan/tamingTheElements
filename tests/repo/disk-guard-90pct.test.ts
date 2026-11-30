import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const GUARD = join(process.cwd(), 'tools/ci/disk-guard-90pct.sh');
const RM = join(process.cwd(), 'tools/ci/rm-merged-worktrees.sh');

const df = (pct: number): string =>
  `Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/disk3s5 100 ${String(pct)} ${String(100 - pct)} ${String(pct)}% /System/Volumes/Data\n`;

interface Fixture {
  dir: string;
  repo: string;
  wt: (n: string) => string;
  git: (cwd: string, ...a: string[]) => string;
}

function fixture(): Fixture {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dg90-'));
  const repo = join(dir, 'repo');
  mkdirSync(repo, { recursive: true });
  const git = (cwd: string, ...a: string[]): string =>
    execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
  git(repo, 'init', '-q', '-b', 'main');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
  return { dir, repo, wt: (n) => join(repo, '.claude', 'worktrees', n), git };
}

describe('rm-merged-worktrees.sh', () => {
  it('removes merged clean agent worktrees; keeps locked, dirty, unmerged and non-agent ones', () => {
    const { dir, repo, wt, git } = fixture();
    try {
      for (const n of ['agent-merged', 'agent-locked', 'agent-dirty', 'agent-unmerged', 'other-merged']) {
        git(repo, 'worktree', 'add', '-q', '-b', n, wt(n), 'main');
      }
      git(repo, 'worktree', 'lock', wt('agent-locked'));
      writeFileSync(join(wt('agent-dirty'), 'x.txt'), 'x');
      writeFileSync(join(wt('agent-unmerged'), 'u.txt'), 'u');
      git(wt('agent-unmerged'), 'add', 'u.txt');
      git(wt('agent-unmerged'), 'commit', '-q', '-m', 'u');
      const out = execFileSync('sh', [RM, repo], { encoding: 'utf8' });
      expect(out).toContain('removed ' + wt('agent-merged'));
      expect(existsSync(wt('agent-merged'))).toBe(false);
      for (const n of ['agent-locked', 'agent-dirty', 'agent-unmerged', 'other-merged']) {
        expect(existsSync(wt(n))).toBe(true);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('disk-guard-90pct.sh', () => {
  const run = (dir: string, repo: string, pct: number): string => {
    writeFileSync(join(dir, 'df.txt'), df(pct));
    return execFileSync('sh', [GUARD], {
      encoding: 'utf8',
      env: {
        ...process.env,
        DISK_GUARD_DF: join(dir, 'df.txt'),
        DISK_GUARD_REPO: repo,
        DISK_GUARD_TICK_CMD: `echo tick-ran > '${join(dir, 'tick.txt')}'`,
      },
    });
  };

  it('does nothing below 90 percent', () => {
    const { dir, repo, wt, git } = fixture();
    try {
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-m', wt('agent-m'), 'main');
      expect(run(dir, repo, 89)).toBe('');
      expect(existsSync(wt('agent-m'))).toBe(true);
      expect(existsSync(join(dir, 'tick.txt'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('removes merged worktrees then runs the tick at or above 90 percent', () => {
    const { dir, repo, wt, git } = fixture();
    try {
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-m', wt('agent-m'), 'main');
      run(dir, repo, 90);
      expect(existsSync(wt('agent-m'))).toBe(false);
      expect(existsSync(join(dir, 'tick.txt'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
