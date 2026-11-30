import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

function setup() {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgp-'));
  const repo = join(dir, 'tamingTheElements');
  const wt = join(repo, '.claude', 'worktrees');
  const git = (cwd: string, ...a: string[]): string =>
    execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, encoding: 'utf8' });
  const run = (mode: string, tiers: Record<string, string>, path?: string): string => {
    writeFileSync(join(dir, 'free.txt'), '10\n');
    return execFileSync('bash', [SCRIPT, mode], {
      encoding: 'utf8',
      env: {
        ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
        T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', T7_GB: '0', IDLE_MIN: '0', ...tiers,
        ...(path ? { PATH: path } : {}),
      },
    });
  };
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
    // The script's idle() test is `find -mmin -IDLE_MIN`; with IDLE_MIN=0 BSD find still matches a file or directory
    // touched moments ago (about 3 of 10 runs), so the fresh worktree looked busy and tier 1 skipped it. Backdate it.
    const old = new Date(Date.now() - 10 * 60_000);
    const age = (q: string): void => {
      utimesSync(q, old, old);
      for (const e of readdirSync(q, { withFileTypes: true })) if (e.isDirectory()) age(join(q, e.name)); else utimesSync(join(q, e.name), old, old);
    };
    age(p);
    return p;
  };
  const gitdir = (p: string): string => git(p, 'rev-parse', '--absolute-git-dir').trim();
  return { dir, repo, git, run, mk, gitdir };
}

describe('disk-guard tier 1 prune tool and tte-e2e-build', () => {
  it('tier 1 calls worktree:prune when the script exists, and falls back to the loop when it fails or is missing', () => {
    const { dir, repo, run, mk } = setup();
    try {
      const merged = mk('wt-merged', false);
      const bin = join(dir, 'bin');
      mkdirSync(bin);
      const marker = join(dir, 'called.txt');
      writeFileSync(join(bin, 'corepack'), `#!/bin/sh\necho "$@" >> '${marker}'\nexit \${FAKE_RC:-0}\n`);
      chmodSync(join(bin, 'corepack'), 0o755);
      const path = `${bin}:${process.env.PATH ?? ''}`;
      // script missing: old loop removes the merged worktree, corepack never called
      const out0 = run('go', {}, path);
      expect(out0).not.toContain('worktree:prune');
      expect(existsSync(marker)).toBe(false);
      expect(existsSync(merged), `tier 1 left the merged worktree; script output:\n${out0}`).toBe(false);
      // script present, dry run: announced
      mkdirSync(join(repo, 'tools', 'dev'), { recursive: true });
      writeFileSync(join(repo, 'tools', 'dev', 'worktree-prune.ts'), '');
      const merged2 = mk('wt-merged2', false);
      expect(run('dry', {}, path)).toContain('would: corepack pnpm worktree:prune --apply --salvage --max 40');
      // script present, success: the tool is invoked with the flags and the loop is skipped
      const out1 = run('go', {}, path);
      expect(out1).toContain('done: worktree:prune --apply --salvage --max 40 --min-age 120');
      expect(execFileSync('cat', [marker], { encoding: 'utf8' })).toContain('pnpm worktree:prune --apply --salvage --max 40 --min-age 120');
      expect(existsSync(merged2)).toBe(true);
      // script present, failing: falls back to the loop
      const out2 = run('go', { FAKE_RC: '3' }, path);
      expect(out2).toContain('FAILED: worktree:prune');
      expect(existsSync(merged2)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);

  it('tier 1 loops worktree:prune until the free-space goal, a round that removes nothing, or the round cap', () => {
    const { dir, repo, run } = setup();
    try {
      mkdirSync(join(repo, 'tools', 'dev'), { recursive: true });
      writeFileSync(join(repo, 'tools', 'dev', 'worktree-prune.ts'), '');
      const bin = join(dir, 'bin');
      mkdirSync(bin);
      const marker = join(dir, 'calls.txt');
      // fake prune: prints a removal each round; from round FREE_AT on it frees space (rewrites the free-space file)
      writeFileSync(join(bin, 'corepack'),
        `#!/bin/sh\necho x >> '${marker}'\nn=$(wc -l < '${marker}')\n[ "$n" -ge "\${FREE_AT:-99}" ] && echo 60 > '${join(dir, 'free.txt')}'\n[ "\${EMPTY:-0}" = 1 ] || echo "removed /x/$n"\nexit 0\n`);
      chmodSync(join(bin, 'corepack'), 0o755);
      const path = `${bin}:${process.env.PATH ?? ''}`;
      const calls = (): number => (existsSync(marker) ? readFileSync(marker, 'utf8').trim().split('\n').length : 0);
      const reset = (): void => { rmSync(marker, { force: true }); };
      const base = { PRUNE_STOP_GB: '50', PRUNE_ROUNDS: '4' };
      run('go', { ...base }, path); // never reaches the goal: stops at the round cap
      expect(calls()).toBe(4);
      reset();
      run('go', { ...base, FREE_AT: '2' }, path); // goal reached in round 2
      expect(calls()).toBe(2);
      reset();
      run('go', { ...base, EMPTY: '1' }, path); // nothing removed: one round
      expect(calls()).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);

  it('worktree count over WT_CAP triggers tier 1 with space free, and the batch loop runs until the count is back under the cap', () => {
    const { dir, repo, run, mk } = setup();
    try {
      mkdirSync(join(repo, 'tools', 'dev'), { recursive: true });
      writeFileSync(join(repo, 'tools', 'dev', 'worktree-prune.ts'), '');
      const wts = ['wt-a', 'wt-b', 'wt-c'].map((n) => mk(n, true));
      const bin = join(dir, 'bin');
      mkdirSync(bin);
      const marker = join(dir, 'calls.txt');
      // fake prune: removes one worktree directory per round
      writeFileSync(join(bin, 'corepack'),
        `#!/bin/sh\necho x >> '${marker}'\nfor d in '${join(repo, '.claude', 'worktrees')}'/*; do rm -rf "$d"; echo "removed $d"; break; done\nexit 0\n`);
      chmodSync(join(bin, 'corepack'), 0o755);
      const path = `${bin}:${process.env.PATH ?? ''}`;
      const calls = (): number => (existsSync(marker) ? readFileSync(marker, 'utf8').trim().split('\n').length : 0);
      const env = { PRUNE_STOP_GB: '5', PRUNE_ROUNDS: '8', T1_GB: '5', WT_CAP: '3' };
      // space free (10 >= 5) and 3 worktrees = cap: nothing runs
      expect(run('go', env, path)).toContain('disk ok');
      expect(calls()).toBe(0);
      // over the cap (cap 1, 3 worktrees): tier 1 runs despite free space, loops until 1 worktree is left (2 rounds)
      const out = run('go', { ...env, WT_CAP: '1' }, path);
      expect(out).toContain('== tier 1');
      expect(calls()).toBe(2);
      expect(wts.filter((p) => existsSync(p)).length).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);

  it('tiers 5 and 6 drop <gitdir>/tte-e2e-build of finished and merged worktrees only', () => {
    const { dir, repo, git, run, mk, gitdir } = setup();
    try {
      const fin = mk('wt-finished', true); // unmerged, committed, clean: tier 5
      const mrg = mk('agent-merged', true);
      git(repo, 'merge', '-q', '--no-ff', '-m', 'merge', 'agent-merged');
      writeFileSync(join(mrg, 'untracked.txt'), 'x'); // dirty: tier 1 leaves it, tier 6 still owns it
      const dirty = mk('wt-dirty', true);
      writeFileSync(join(dirty, 'untracked.txt'), 'x');
      const gds = [fin, mrg, dirty].map((p) => join(gitdir(p), 'tte-e2e-build'));
      for (const g of gds) {
        mkdirSync(g, { recursive: true });
        writeFileSync(join(g, 'x'), 'x');
      }
      const out = run('go', { T1_GB: '50', T5_GB: '50', T6_GB: '50', FINISHED_MIN: '0' }, undefined);
      expect(out).toContain('tier 5');
      expect(existsSync(gds[0] as string)).toBe(false);
      expect(existsSync(gds[1] as string)).toBe(false);
      expect(existsSync(gds[2] as string)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60000);
});
