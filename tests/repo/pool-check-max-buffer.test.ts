import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POOL_GIT_MAX_BUFFER } from '../../tools/ci/pool-done';

// 2026-12-18: 930 unmerged branches -> 83.7 MiB of `ideas/done` trees from `git cat-file --batch`; the old 64 MiB cap
// threw ENOBUFS, queuedDoneIndex failed closed and pool:check refused every claim (exit 10 "done-state UNKNOWN").
const MEASURED_BYTES = Math.ceil(83.7 * 1024 * 1024);

describe('pool:check git stdout cap', () => {
  it('holds the measured 2026-12-18 output with at least 4x headroom', () => {
    expect(POOL_GIT_MAX_BUFFER).toBeGreaterThanOrEqual(4 * MEASURED_BYTES);
  });

  it('pool-check.ts passes the shared cap to its git runner (no literal 64 MiB)', () => {
    const src = readFileSync(new URL('../../tools/ci/pool-check.ts', import.meta.url), 'utf8');
    expect(src).toContain('maxBuffer: POOL_GIT_MAX_BUFFER');
    expect(src).not.toMatch(/maxBuffer:\s*64\s*\*\s*1024\s*\*\s*1024/);
  });

  it('execFileSync throws ENOBUFS when output exceeds the cap (the failure mode the cap guards)', () => {
    expect(() => execFileSync(process.execPath, ['-e', 'process.stdout.write("x".repeat(2048))'], { maxBuffer: 1024, timeout: 20_000 }))
      .toThrow(/ENOBUFS|maxBuffer/);
  });
});
