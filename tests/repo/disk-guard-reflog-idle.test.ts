import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

function oldFiles(p: string): void {
  const old = new Date(Date.now() - 3 * 24 * 3600 * 1000);
  for (const n of readdirSync(p)) {
    const f = join(p, n);
    if (n === 'node_modules') continue;
    if (statSync(f).isDirectory()) oldFiles(f);
    utimesSync(f, old, old);
  }
  utimesSync(p, old, old);
}

describe('disk-guard idle detection ignores the reflog file mtime', () => {
  it('removes a merged worktree whose logs/HEAD was rewritten now (gc) but whose last entry is 3 days old; tier 7 never runs uv', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgrl-'));
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
    try {
      mkdirSync(wt, { recursive: true });
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-gc', join(wt, 'agent-gc'), 'main');
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-live', join(wt, 'agent-live'), 'main');
      oldFiles(join(wt, 'agent-gc'));
      oldFiles(join(wt, 'agent-live'));
      // agent-gc: entry 3 days old, file mtime fresh (what git gc leaves behind)
      const old = String(Math.floor(Date.now() / 1000) - 3 * 24 * 3600);
      const log = join(repo, '.git', 'worktrees', 'agent-gc', 'logs', 'HEAD');
      writeFileSync(log, readFileSync(log, 'utf8').replace(/> \d+ ([+-]\d{4})\t/g, `> ${old} $1\t`));
      expect(Date.now() - statSync(log).mtimeMs).toBeLessThan(60_000);
      // a stub uv on PATH: tier 7 must not call it
      const bin = join(dir, 'bin');
      mkdirSync(bin, { recursive: true });
      writeFileSync(join(bin, 'uv'), `#!/bin/sh\ntouch '${join(dir, 'uv-ran')}'\n`, { mode: 0o755 });
      writeFileSync(join(dir, 'free.txt'), '10\n');
      const out = execFileSync('bash', [SCRIPT, 'go'], {
        encoding: 'utf8',
        env: { ...hermetic(process.env), PATH: `${bin}:${process.env.PATH ?? ''}`, HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'),
          DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'), T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', T7_GB: '50' },
      });
      expect(existsSync(join(wt, 'agent-gc')), out).toBe(false); // old entry = idle despite the fresh mtime
      expect(existsSync(join(wt, 'agent-live'))).toBe(true); // fresh entry = active
      expect(existsSync(join(dir, 'uv-ran'))).toBe(false);
      expect(out).not.toContain('uv cache');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
