import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';
import { scratchGit } from './scratch-git-testkit';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

// A fake `corepack`: round 1 removes a worktree at once, later rounds take 30 s (a slow du over big worktrees).
function run(firstRemoves: boolean): { status: number | null; out: string; log: string } {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgb-'));
  try {
    const repo = join(dir, 'tamingTheElements');
    mkdirSync(join(repo, 'tools', 'dev'), { recursive: true });
    mkdirSync(join(repo, '.claude', 'worktrees'), { recursive: true });
    writeFileSync(join(repo, 'tools', 'dev', 'worktree-prune.ts'), '');
    scratchGit(repo)('init', '-q', '-b', 'main');
    const bin = join(dir, 'bin');
    mkdirSync(bin);
    const n = join(dir, 'n');
    writeFileSync(join(bin, 'corepack'),
      `#!/bin/sh\nif [ ! -f '${n}' ]; then : > '${n}'; ${firstRemoves ? 'echo "removed 1 worktrees"' : 'sleep 30'}; exit 0; fi\nsleep 30\n`);
    chmodSync(join(bin, 'corepack'), 0o755);
    writeFileSync(join(dir, 'free.txt'), '10\n');
    const r = spawnSync('bash', [SCRIPT, 'go'], {
      encoding: 'utf8', timeout: 60_000,
      env: {
        ...hermetic(process.env), HOME: dir, PATH: `${bin}:${process.env.PATH ?? ''}`, DISK_GUARD_LOG: join(dir, 'dg.log'),
        DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'), T1_GB: '50', T2_GB: '0', T3_GB: '0', T4_GB: '0', T5_GB: '0', T6_GB: '0', T7_GB: '0',
        PRUNE_STOP_GB: '999', DISK_GUARD_TIER_SEC: '2', DISK_GUARD_TIER1_SEC: '3',
      },
    });
    return { status: r.status, out: r.stdout, log: readFileSync(join(dir, 'dg.log'), 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('disk-guard tier 1 time budget', () => {
  it('a tier 1 that removed worktrees and then ran out of time is a budget stop, not a stall', () => {
    const r = run(true);
    expect(r.out).toContain('tier 1 reached its 3s budget after progress');
    expect(r.out).not.toContain('stalled');
    expect(r.log).not.toMatch(/tier=1 stalled/);
    expect(r.log).toMatch(/tier=1 budget=3s progress=1/);
    expect(r.out).not.toContain('failed action(s) or stalled tier(s)');
  });

  it('a tier 1 that made no progress still stalls and fails', () => {
    const r = run(false);
    expect(r.out).toContain('tier 1 stalled (over 3s)');
    expect(r.status).toBe(1);
  });
});
