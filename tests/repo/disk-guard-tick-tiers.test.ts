import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAUNCH_FLOOR_GB } from '../../tools/ci/pool-disk';
import { hermetic } from './disk-guard-hermetic';
import { scratchGit } from './scratch-git-testkit';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

// Free space is stubbed from a file and tier bodies are no-ops (DISK_GUARD_STUB_TIERS), so nothing is deleted.
function run(seq: number[], extra: Record<string, string> = {}): { out: string; log: string; err: string } {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgt-'));
  const log = join(dir, 'dg.log');
  const freeSeq = join(dir, 'free.txt');
  writeFileSync(freeSeq, seq.join('\n') + '\n');
  // The script runs `git -C $HOME/tamingTheElements ...`; give it a real repo so git has no missing directory to fail on.
  const repo = join(dir, 'tamingTheElements');
  mkdirSync(repo);
  scratchGit(repo)('init', '-q', '-b', 'main');
  try {
    const r = spawnSync('bash', [SCRIPT, 'go'], {
      encoding: 'utf8', timeout: 60_000,
      env: {
        ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: log, DISK_GUARD_FREE_SEQ: freeSeq, DISK_GUARD_STUB_TIERS: '1',
        T1_GB: '50', T2_GB: '50', T3_GB: '40', T4_GB: '25', ...extra,
      },
    });
    // A stalled tier is a real failure and exits 1 (disk-guard-exit-status.test.ts); this case only checks the logging.
    if (r.status !== 0 && !(r.status === 1 && extra.DISK_GUARD_STALL_TIER)) throw new Error(`disk-guard exited ${String(r.status)}: ${r.stderr}`);
    return { out: r.stdout, log: readFileSync(log, 'utf8'), err: r.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('disk-guard tier loop', () => {
  it('logs elapsed seconds per tier and runs every tier while free space stays under its threshold', () => {
    const { out, log, err } = run([10]);
    expect(err).not.toContain('fatal:');
    for (const n of [1, 2, 3, 4, 5]) {
      expect(out).toMatch(new RegExp(`tier ${String(n)} took \\d+s`));
      expect(log).toMatch(new RegExp(`tier=${String(n)} elapsed=\\d+s`));
    }
  });

  it('re-checks free space after each tier and skips the rest once above the floor', () => {
    const { out, log } = run([20, 60]);
    expect(out).toMatch(/tier 1 took \d+s/);
    expect(out).toContain('skip tier 2: 60G free is at or above the floor (50G)');
    expect(out).not.toMatch(/tier [234] took/);
    expect(log).not.toMatch(/tier=[234]/);
  });

  it('logs "tier N stalled" for a tier past its time limit and moves on to the next tier', () => {
    const { out, log } = run([10], { DISK_GUARD_STALL_TIER: '2', DISK_GUARD_TIER_SEC: '2' });
    expect(out).toContain('tier 2 stalled');
    expect(log).toMatch(/tier=2 stalled=2s/);
    expect(out).toMatch(/tier 3 took \d+s/);
    expect(out).toMatch(/tier 4 took \d+s/);
  });

  it('a second go run exits at once while the first holds the lock', async () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgl-'));
    writeFileSync(join(dir, 'free.txt'), '10\n');
    const env = {
      ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
      DISK_GUARD_STUB_TIERS: '1', T1_GB: '50', T2_GB: '50', T3_GB: '40', T4_GB: '25',
      DISK_GUARD_STALL_TIER: '1', DISK_GUARD_TIER_SEC: '600',
    };
    const first = spawn('bash', [SCRIPT, 'go'], { env, stdio: 'ignore' /* spawn-timeout-ok: killed in finally */ });
    try {
      const lock = join(dir, 'claudetmp', 'disk-guard.lock');
      for (let i = 0; i < 100 && !existsSync(join(lock, 'pid')); i++) await new Promise((r) => setTimeout(r, 100));
      expect(existsSync(lock)).toBe(true);
      const t0 = Date.now();
      const out = execFileSync('bash', [SCRIPT, 'go'], { encoding: 'utf8', timeout: 60_000, env });
      expect(out).toContain('already running');
      expect(Date.now() - t0).toBeLessThan(5000);
    } finally {
      const closed = new Promise<void>((resolve) => {
        if (first.exitCode !== null || first.signalCode !== null) resolve();
        else first.once('close', () => { resolve(); });
      });
      first.kill('SIGTERM');
      const killer = setTimeout(() => first.kill('SIGKILL'), 15_000);
      await closed;
      clearTimeout(killer);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('tier 5 removes node_modules and build output of finished unmerged worktrees, never locked, dirty or main', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dg5-'));
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string => scratchGit(cwd)(...a);
    try {
      mkdirSync(wt, { recursive: true });
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
      const mk = (name: string): string => {
        const p = join(wt, name);
        git(repo, 'worktree', 'add', '-q', '-b', name, p, 'main');
        writeFileSync(join(p, 'f.txt'), name);
        git(p, 'add', 'f.txt');
        git(p, 'commit', '-q', '-m', name);
        for (const d of ['node_modules', 'test-results']) mkdirSync(join(p, d), { recursive: true });
        writeFileSync(join(p, 'node_modules', 'x'), 'x');
        return p;
      };
      const fin = mk('fin');
      const lockd = mk('lockd');
      git(repo, 'worktree', 'lock', lockd);
      const dirty = mk('dirty');
      writeFileSync(join(dirty, 'uncommitted.txt'), 'u');
      mkdirSync(join(repo, 'node_modules'));
      const freeSeq = join(dir, 'free.txt');
      writeFileSync(freeSeq, '10\n');
      execFileSync('bash', [SCRIPT, 'go'], {
        encoding: 'utf8', timeout: 60_000,
        env: {
          ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: freeSeq,
          T1_GB: '50', T2_GB: '50', T3_GB: '0', T4_GB: '0', T5_GB: '50', IDLE_MIN: '100000', FINISHED_MIN: '0',
        },
      });
      expect(existsSync(join(fin, 'node_modules'))).toBe(false);
      expect(existsSync(join(fin, 'test-results'))).toBe(false);
      expect(readFileSync(join(fin, 'f.txt'), 'utf8')).toBe('fin');
      expect(existsSync(join(lockd, 'node_modules'))).toBe(true);
      expect(existsSync(join(dirty, 'node_modules'))).toBe(true);
      expect(existsSync(join(repo, 'node_modules'))).toBe(true);
      expect(git(repo, 'branch', '--list', 'fin')).toContain('fin');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('disk-guard tier 1 under the launch floor', () => {
  it('FLOOR_GB default matches LAUNCH_FLOOR_GB', () => {
    expect(readFileSync(SCRIPT, 'utf8')).toContain(`FLOOR=\${FLOOR_GB:-${String(LAUNCH_FLOOR_GB)}}`);
  });

  function scenario(free: number, locked = false, age = true): { removed: Record<string, boolean> } {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgf-'));
    const repo = join(dir, 'tamingTheElements');
    const wt = join(repo, '.claude', 'worktrees');
    const git = (cwd: string, ...a: string[]): string => scratchGit(cwd)(...a);
    let agent: ReturnType<typeof spawn> | undefined;
    try {
      mkdirSync(wt, { recursive: true });
      git(repo, 'init', '-q', '-b', 'main');
      git(repo, 'commit', '-q', '--allow-empty', '-m', 'base');
      const mk = (name: string, commit: boolean): string => {
        const p = join(wt, name);
        git(repo, 'worktree', 'add', '-q', '-b', name, p, 'main');
        if (commit) {
          writeFileSync(join(p, `${name}.txt`), name);
          git(p, 'add', `${name}.txt`);
          git(p, 'commit', '-q', '-m', name);
        }
        return p;
      };
      const names = ['merged', 'busy', 'dirty', 'unmerged', 'fresh'];
      mk('merged', true); const busy = mk('busy', true); const dirty = mk('dirty', true);
      mk('unmerged', true); mk('fresh', false);
      for (const n of ['merged', 'busy', 'dirty']) git(repo, 'merge', '-q', '--no-ff', '-m', `m ${n}`, n);
      writeFileSync(join(dirty, 'u.txt'), 'u');
      if (locked) git(repo, 'worktree', 'lock', '--reason', `claimed (pid ${String(process.pid)})`, join(wt, 'merged'));
      if (locked && age) {
        const old = new Date(Date.now() - 3 * 3600_000);
        for (const f of [join(wt, 'merged'), join(wt, 'merged', 'merged.txt'), join(wt, 'merged', '.git')]) utimesSync(f, old, old);
      }
      agent = spawn('sleep', ['60'], { cwd: busy, stdio: 'ignore' /* spawn-timeout-ok: killed by the test */ });
      writeFileSync(join(dir, 'free.txt'), `${String(free)}\n`);
      execFileSync('bash', [SCRIPT, 'go'], {
        encoding: 'utf8', timeout: 60_000,
        env: {
          ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
          T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', IDLE_MIN: '100000',
        },
      });
      return { removed: Object.fromEntries(names.map((n) => [n, !existsSync(join(wt, n))])) };
    } finally {
      agent?.kill('SIGKILL');
      rmSync(dir, { recursive: true, force: true });
    }
  }

  it('below the floor removes a clean merged worktree of any age but keeps busy, dirty, unmerged and fresh ones', () => {
    expect(scenario(10).removed).toEqual({ merged: true, busy: false, dirty: false, unmerged: false, fresh: false });
  });

  it('above the floor the age filter still protects a recently touched merged worktree', () => {
    expect(scenario(30).removed.merged).toBe(false);
  });

  it('removes a clean merged worktree whose lock names a live pid but which has been idle (stale session lock)', () => {
    expect(scenario(10, true, true).removed.merged).toBe(true);
  });

  it('keeps a locked worktree with a live pid that had a file change in the last 30 minutes', () => {
    expect(scenario(10, true, false).removed.merged).toBe(false);
  });
});
