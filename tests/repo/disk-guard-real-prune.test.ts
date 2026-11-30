import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const ROOT = process.cwd();
const SCRIPT = join(ROOT, 'tools/ci/disk-guard.sh');

function age(p: string, days: number): void {
  const old = new Date(Date.now() - days * 24 * 3600 * 1000);
  for (const n of readdirSync(p)) {
    const f = join(p, n);
    if (n === '.git') continue;
    if (statSync(f).isDirectory()) age(f, days);
    utimesSync(f, old, old);
  }
  utimesSync(p, old, old);
}

describe('disk-guard tier 1 runs the REAL worktree:prune against a throwaway repo', () => {
  it('removes a merged clean idle worktree, keeps a dirty one and a young one', () => {
    mkdirSync(join(ROOT, '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(ROOT, '.scratch', 'dgrp-'));
    const repo = join(dir, 'tamingTheElements'); // the script derives REPO from HOME
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string =>
      execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
    try {
      mkdirSync(wt, { recursive: true });
      mkdirSync(join(repo, 'tools', 'dev'), { recursive: true });
      writeFileSync(join(repo, 'tools', 'dev', 'worktree-prune.ts'), '// placeholder: the shim runs the real one\n');
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'add', '.');
      git(repo, 'commit', '-q', '-m', 'base');
      const mk = (name: string): string => {
        const p = join(wt, name);
        git(repo, 'worktree', 'add', '-q', '-b', name, p, 'main');
        return p;
      };
      const merged = mk('agent-merged');
      const dirty = mk('agent-dirty');
      const young = mk('agent-young');
      writeFileSync(join(dirty, 'wip.txt'), 'uncommitted');
      // backdate only the merged worktree; the dirty one is fresh too (an OLD dirty one is salvaged by design, then removed)
      const oldTs = String(Math.floor(Date.now() / 1000) - 3 * 24 * 3600);
      for (const n of ['agent-merged']) {
        const log = join(repo, '.git', 'worktrees', n, 'logs', 'HEAD');
        writeFileSync(log, readFileSync(log, 'utf8').replace(/> \d+ ([+-]\d{4})(?=\t|$)/gm, `> ${oldTs} $1`));
        age(join(wt, n), 3);
      }
      // corepack shim: `pnpm worktree:prune ...` runs the real tool from this checkout, cwd = the temp repo
      const bin = join(dir, 'bin');
      mkdirSync(bin);
      writeFileSync(join(bin, 'corepack'),
        `#!/bin/sh\nshift 2\nexec '${join(ROOT, 'node_modules', '.bin', 'tsx')}' '${join(ROOT, 'tools/dev/worktree-prune.ts')}' "$@"\n`);
      chmodSync(join(bin, 'corepack'), 0o755);
      writeFileSync(join(dir, 'free.txt'), '10\n');
      const out = execFileSync('bash', [SCRIPT, 'go'], {
        encoding: 'utf8',
        env: { ...hermetic(process.env), PATH: `${bin}:${process.env.PATH ?? ''}`, HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'),
          DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'), T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', T7_GB: '0', PRUNE_ROUNDS: '1' },
      });
      expect(out, 'the real prune path must run, not the fallback loop').toContain('done: worktree:prune');
      expect(existsSync(merged), out).toBe(false);
      expect(existsSync(dirty), out).toBe(true);
      expect(existsSync(young), out).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);
});
