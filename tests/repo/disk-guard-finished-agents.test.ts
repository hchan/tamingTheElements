import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const TICK = join(process.cwd(), 'tools/ci/disk-guard-tick.sh');
const RM = join(process.cwd(), 'tools/ci/rm-merged-worktrees.sh');

function age(p: string): void {
  const old = new Date(Date.now() - 8 * 3600 * 1000);
  for (const n of readdirSync(p)) {
    const f = join(p, n);
    if (statSync(f).isDirectory()) age(f);
    // the guard reads the reflog ENTRY time, so aging a worktree rewrites the entries too
    if (f.endsWith(join('logs', 'HEAD'))) {
      const t = String(Math.floor(old.getTime() / 1000));
      writeFileSync(f, readFileSync(f, 'utf8').replace(/> \d+ ([+-]\d{4})\t/g, `> ${t} $1\t`));
    }
    utimesSync(f, old, old);
  }
  utimesSync(p, old, old);
}

describe('disk guard reclaims finished agents locked by the live coordinator pid', () => {
  it('removes idle merged/0-ahead worktrees; keeps dirty, ahead and recently active ones', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgfin-'));
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
    try {
      mkdirSync(wt, { recursive: true });
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
      const names = ['agent-merged', 'agent-zero', 'agent-dirty', 'agent-ahead', 'agent-fresh'];
      for (const n of names) {
        git(repo, 'worktree', 'add', '-q', '-b', n, join(wt, n), 'main');
        git(repo, 'worktree', 'lock', '--reason', `claude agent x (pid ${String(process.pid)})`, join(wt, n));
      }
      writeFileSync(join(wt, 'agent-merged', 'm.txt'), 'm');
      git(join(wt, 'agent-merged'), 'add', 'm.txt');
      git(join(wt, 'agent-merged'), 'commit', '-q', '-m', 'm');
      git(repo, 'merge', '-q', '--no-ff', '-m', 'merge', 'agent-merged');
      writeFileSync(join(wt, 'agent-dirty', 'd.txt'), 'd');
      writeFileSync(join(wt, 'agent-ahead', 'a.txt'), 'a');
      git(join(wt, 'agent-ahead'), 'add', 'a.txt');
      git(join(wt, 'agent-ahead'), 'commit', '-q', '-m', 'a');
      for (const n of names) {
        if (n === 'agent-fresh') continue;
        age(join(wt, n));
        age(join(repo, '.git', 'worktrees', n));
      }
      const env = {
        ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), T1_GB: '999', DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
      };
      writeFileSync(join(dir, 'free.txt'), '10\n');
      const out = execFileSync('sh', [TICK, 'go'], { encoding: 'utf8', env });
      expect(out).toContain('five largest worktrees:');
      for (const n of ['agent-merged', 'agent-zero']) expect(existsSync(join(wt, n)), n).toBe(false);
      for (const n of ['agent-dirty', 'agent-ahead', 'agent-fresh']) expect(existsSync(join(wt, n)), n).toBe(true);

      // the 90% path (rm-merged-worktrees.sh) follows the same rule
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-m2', join(wt, 'agent-m2'), 'main');
      git(repo, 'worktree', 'lock', '--reason', `x (pid ${String(process.pid)})`, join(wt, 'agent-m2'));
      age(join(wt, 'agent-m2'));
      const rm = execFileSync('sh', [RM, '--apply', repo], { encoding: 'utf8', env: hermetic(process.env) });
      expect(rm).toContain('removed');
      expect(existsSync(join(wt, 'agent-m2'))).toBe(false);
      for (const n of ['agent-dirty', 'agent-ahead', 'agent-fresh']) expect(existsSync(join(wt, n)), n).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 90000);
});
