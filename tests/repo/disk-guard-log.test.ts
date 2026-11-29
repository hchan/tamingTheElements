import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(process.cwd(), 'tools/ci/disk-guard.sh');

describe('disk-guard trend log line', () => {
  it('formats ISO time, free GB, percent used and worktrees removed', () => {
    const out = execFileSync('bash', [SCRIPT, 'line'], {
      encoding: 'utf8',
      env: { ...process.env, NOW_ISO: '2026-11-29T01:02:03Z', FREE_GB: '87', USED_PCT: '91', REMOVED: '3' },
    });
    expect(out).toBe('2026-11-29T01:02:03Z free=87G used=91% worktrees_removed=3\n');
  });

  it('appends one line per run to DISK_GUARD_LOG', () => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const dir = mkdtempSync(join(process.cwd(), '.scratch', 'dg-'));
    const log = join(dir, 'sub', 'dg.log');
    try {
      // T1_GB=0 keeps the run on the "disk ok" path so nothing is removed.
      execFileSync('bash', [SCRIPT, 'dry'], { encoding: 'utf8', env: { ...process.env, T1_GB: '0', HOME: dir, DISK_GUARD_LOG: log } });
      const lines = readFileSync(log, 'utf8').trim().split('\n');
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ free=\d+G used=\d+% worktrees_removed=0$/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
