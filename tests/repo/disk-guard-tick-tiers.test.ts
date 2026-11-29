import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

// Free space is stubbed from a file and tier bodies are no-ops (DISK_GUARD_STUB_TIERS), so nothing is deleted.
function run(seq: number[], extra: Record<string, string> = {}): { out: string; log: string } {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dgt-'));
  const log = join(dir, 'dg.log');
  const freeSeq = join(dir, 'free.txt');
  writeFileSync(freeSeq, seq.join('\n') + '\n');
  try {
    const out = execFileSync('bash', [SCRIPT, 'go'], {
      encoding: 'utf8',
      env: {
        ...process.env, HOME: dir, DISK_GUARD_LOG: log, DISK_GUARD_FREE_SEQ: freeSeq, DISK_GUARD_STUB_TIERS: '1',
        T1_GB: '50', T2_GB: '50', T3_GB: '40', T4_GB: '25', ...extra,
      },
    });
    return { out, log: readFileSync(log, 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('disk-guard tier loop', () => {
  it('logs elapsed seconds per tier and runs every tier while free space stays under its threshold', () => {
    const { out, log } = run([10]);
    for (const n of [1, 2, 3, 4]) {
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
      ...process.env, HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
      DISK_GUARD_STUB_TIERS: '1', T1_GB: '50', T2_GB: '50', T3_GB: '40', T4_GB: '25',
      DISK_GUARD_STALL_TIER: '1', DISK_GUARD_TIER_SEC: '20',
    };
    const first = spawn('bash', [SCRIPT, 'go'], { env, stdio: 'ignore' });
    try {
      const lock = join(dir, 'claudetmp', 'disk-guard.lock');
      for (let i = 0; i < 100 && !existsSync(join(lock, 'pid')); i++) await new Promise((r) => setTimeout(r, 100));
      expect(existsSync(lock)).toBe(true);
      const t0 = Date.now();
      const out = execFileSync('bash', [SCRIPT, 'go'], { encoding: 'utf8', env });
      expect(out).toContain('already running');
      expect(Date.now() - t0).toBeLessThan(5000);
    } finally {
      first.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 1500));
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
