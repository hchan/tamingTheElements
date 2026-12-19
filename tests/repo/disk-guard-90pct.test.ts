import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';
import { scratchGit } from './scratch-git-testkit';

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
  const git = (cwd: string, ...a: string[]): string => scratchGit(cwd)(...a);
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
      const out = execFileSync('sh', [RM, '--apply', repo], { encoding: 'utf8', timeout: 60_000, env: hermetic(process.env) });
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

describe('rm-merged-worktrees.sh dry run', () => {
  it('is a dry run without --apply: reports would remove and keeps the worktree', () => {
    const { dir, repo, wt, git } = fixture();
    try {
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-m', wt('agent-m'), 'main');
      const out = execFileSync('sh', [RM, repo], { encoding: 'utf8', timeout: 60_000, env: hermetic(process.env) });
      expect(out).toContain('would remove ' + wt('agent-m'));
      expect(existsSync(wt('agent-m'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('disk-guard-90pct.sh', () => {
  const run = (dir: string, repo: string, pct: number): string => {
    writeFileSync(join(dir, 'df.txt'), df(pct));
    return execFileSync('sh', [GUARD], {
      encoding: 'utf8', timeout: 60_000,
      env: {
        ...hermetic(process.env),
        DISK_GUARD_DF: join(dir, 'df.txt'),
        DISK_GUARD_REPO: repo, DISK_GUARD_SYNC: '1',
        DISK_GUARD_STATE: join(dir, 'state'),
        DISK_GUARD_TICK_CMD: `echo tick-ran > '${join(dir, 'tick.txt')}'`,
      },
    });
  };

  it('does nothing below 80 percent', () => {
    const { dir, repo, wt, git } = fixture();
    try {
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-m', wt('agent-m'), 'main');
      expect(run(dir, repo, 79)).toBe('');
      expect(existsSync(wt('agent-m'))).toBe(true);
      expect(existsSync(join(dir, 'tick.txt'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('exits 3 with one stderr line when df output cannot be parsed, and cleans nothing', () => {
    const { dir, repo, wt, git } = fixture();
    try {
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-m', wt('agent-m'), 'main');
      for (const text of ['garbage\nnot a df line at all\n', '']) {
        writeFileSync(join(dir, 'df.txt'), text);
        const r = spawnSync('sh', [GUARD], {
          encoding: 'utf8', timeout: 60_000,
          env: {
            ...hermetic(process.env), DISK_GUARD_DF: join(dir, 'df.txt'), DISK_GUARD_REPO: repo, DISK_GUARD_SYNC: '1', DISK_GUARD_STATE: join(dir, 'state'),
            DISK_GUARD_TICK_CMD: `echo tick-ran > '${join(dir, 'tick.txt')}'`,
          },
        });
        expect(r.status).toBe(3);
        expect(r.stderr).toBe('disk-guard: cannot read disk usage\n');
        expect(r.stdout).toBe('');
      }
      expect(existsSync(wt('agent-m'))).toBe(true);
      expect(existsSync(join(dir, 'tick.txt'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('removes merged worktrees then runs the tick at or above 80 percent', () => {
    const { dir, repo, wt, git } = fixture();
    try {
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-m', wt('agent-m'), 'main');
      run(dir, repo, 86);
      expect(existsSync(wt('agent-m'))).toBe(false);
      expect(existsSync(join(dir, 'tick.txt'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps cleaning between 78 and 80 percent once started, and stops under 78', () => {
    const { dir, repo, wt, git } = fixture();
    const state = join(dir, 'state');
    const go = (pct: number): string => {
      writeFileSync(join(dir, 'df.txt'), df(pct));
      return execFileSync('sh', [GUARD], {
        encoding: 'utf8', timeout: 60_000,
        env: {
          ...hermetic(process.env), DISK_GUARD_DF: join(dir, 'df.txt'), DISK_GUARD_REPO: repo, DISK_GUARD_SYNC: '1', DISK_GUARD_STATE: state,
          DISK_GUARD_TICK_CMD: `echo tick-ran >> '${join(dir, 'tick.txt')}'`,
        },
      });
    };
    try {
      expect(go(79)).toBe('');
      expect(go(80)).toContain('cleaning');
      git(repo, 'worktree', 'add', '-q', '-b', 'agent-m', wt('agent-m'), 'main');
      expect(go(79)).toContain('cleaning');
      expect(existsSync(wt('agent-m'))).toBe(false);
      expect(go(77)).toBe('');
      expect(go(79)).toBe('');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('disk-guard-90pct.sh detached prune', () => {
  it('returns before a slow prune ends, prints the log path, and the log gets the prune output', () => {
    const { dir, repo } = fixture();
    try {
      writeFileSync(join(dir, 'df.txt'), df(86));
      const log = join(dir, 'prune.log');
      const t0 = Date.now();
      const out = execFileSync('sh', [GUARD], {
        encoding: 'utf8', timeout: 60_000,
        env: {
          ...hermetic(process.env), DISK_GUARD_DF: join(dir, 'df.txt'), DISK_GUARD_REPO: repo, DISK_GUARD_STATE: join(dir, 'state'),
          DISK_GUARD_TICK_CMD: 'true', DISK_GUARD_PRUNE_LOG: log,
          DISK_GUARD_PRUNE_CMD: 'sleep 3; echo pruned-after-sleep',
        },
      });
      expect(Date.now() - t0).toBeLessThan(2500);
      expect(out).toContain(`log: ${log}`);
      const deadline = Date.now() + 15_000;
      while (Date.now() < deadline && !(existsSync(log) && readFileSync(log, 'utf8').includes('pruned-after-sleep'))) {
        spawnSync('sleep', ['0.2'], { timeout: 5_000 });
      }
      expect(readFileSync(log, 'utf8')).toContain('pruned-after-sleep');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('disk-guard-tick.sh tier 1 threshold', () => {
  const TICK = join(process.cwd(), 'tools/ci/disk-guard-tick.sh');
  const tick = (totalGiB: number, freeGiB: number): string => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgt1-'));
    const kb = (g: number): number => g * 1048576;
    writeFileSync(join(dir, 'df.txt'),
      `Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/d 0 ${String(kb(totalGiB - freeGiB))} ${String(kb(freeGiB))} 0% /\n`);
    writeFileSync(join(dir, 'free.txt'), `${String(freeGiB)}\n`);
    try {
      const env = { ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
        DISK_GUARD_DF: join(dir, 'df.txt'), DISK_GUARD_STUB_TIERS: '1', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0' } as Record<string, string | undefined>;
      delete env.T1_GB;
      return execFileSync('sh', [TICK, 'go'], { encoding: 'utf8', timeout: 60_000, env });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };

  it('derives the default from the volume size: 20 percent plus 1 GiB (1000 GiB disk: tier 1 at 150 GiB free)', () => {
    expect(tick(1000, 150)).toMatch(/tier 1 took/);
  });

  it('does not run tier 1 on a small volume with the same free space (100 GiB disk: threshold 21)', () => {
    expect(tick(100, 150)).not.toMatch(/tier 1 took/);
  });
});

describe('disk guard threshold wording', () => {
  it('the launchd template and REPO-MAP state 80/78, never a 90 percent trigger', () => {
    const plist = readFileSync(join(process.cwd(), 'tools/ci/launchd/dev.tte.disk-guard.plist.template'), 'utf8');
    const map = readFileSync(join(process.cwd(), 'docs/REPO-MAP.md'), 'utf8');
    const line = map.split('\n').find((l) => l.startsWith('- Disk guard:')) ?? '';
    expect(plist).toContain('starts at 80% used, stops under 78%');
    expect(plist).not.toMatch(/above 90%/);
    expect(line).toContain('starts at 80% used and stops under 78%');
  });
});
