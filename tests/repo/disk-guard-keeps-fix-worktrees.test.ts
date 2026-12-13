import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hermetic } from './disk-guard-hermetic';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

// The nightly fix job reuses .scratch/nightly-fix-wt and .scratch/nightly-fix-merge for days (their top-level mtime stays old);
// tier 3's "stale .scratch" sweep must not delete them from under a running fix or turn the next prep into a 1.1 GB reinstall.
describe('disk-guard tier 3 keeps the nightly worktrees', () => {
  it('removes other stale .scratch entries but keeps nightly-wt, nightly-fix-wt and nightly-fix-merge', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dg3-'));
    const scratch = join(dir, 'tamingTheElements', '.scratch');
    try {
      const old = new Date(Date.now() - 10 * 86_400_000);
      for (const n of ['nightly-wt', 'nightly-fix-wt', 'nightly-fix-merge', 'stale-other']) {
        mkdirSync(join(scratch, n), { recursive: true });
        writeFileSync(join(scratch, n, 'x'), 'x');
        utimesSync(join(scratch, n), old, old);
      }
      writeFileSync(join(dir, 'free.txt'), '10\n');
      execFileSync('bash', [SCRIPT, 'go'], {
        encoding: 'utf8',
        timeout: 120_000,
        env: {
          ...hermetic(process.env), HOME: dir, DISK_GUARD_LOG: join(dir, 'dg.log'), DISK_GUARD_FREE_SEQ: join(dir, 'free.txt'),
          T1_GB: '50', T2_GB: '0', T3_GB: '50', T4_GB: '0', T5_GB: '0', T6_GB: '0', IDLE_MIN: '0',
        },
      });
      expect(existsSync(join(scratch, 'stale-other'))).toBe(false);
      for (const n of ['nightly-wt', 'nightly-fix-wt', 'nightly-fix-merge']) expect(existsSync(join(scratch, n))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
