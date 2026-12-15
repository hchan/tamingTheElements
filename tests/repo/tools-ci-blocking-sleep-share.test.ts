import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Ratchet: the blocking sleep (Atomics.wait on a fresh SharedArrayBuffer) is defined once, in tools/sleep.ts.
// REMAINING shrinks only; files outside this slice (nightly-fix, merge-queue, nightly-e2e) are listed until migrated.
const REMAINING = new Set(['tools/ci/mq-add.ts', 'tools/ci/nightly-fix.ts', 'tools/ci/pool-check.ts']);

describe('tools/ci blocking sleep share', () => {
  it('only tools/sleep.ts builds a SharedArrayBuffer(4) sleep (plus the shrinking REMAINING list)', () => {
    const out = execFileSync('git', ['grep', '-l', 'new SharedArrayBuffer(4)', '--', 'tools'], { encoding: 'utf8', timeout: 30_000 });
    const files = out.split('\n').filter(Boolean).filter((f) => f !== 'tools/sleep.ts' && !REMAINING.has(f));
    expect(files).toEqual([]);
  });
});
