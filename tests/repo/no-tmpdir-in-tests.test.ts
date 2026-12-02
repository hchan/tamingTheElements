import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Tests must not use os.tmpdir() (repo rule: no /tmp); fixtures go under the gitignored .scratch/. */
const LEGACY_TMPDIR_USERS = [
  'browser-slot-owner.test.ts',
  'check-pc.test.ts',
  'coord-state-lease.test.ts',
  'cpu-slot-pc-only.test.ts',
  'cpu-slot.test.ts',
  'coord-state.test.ts',
  'e2e-failure-detail.test.ts',
  'gate-pc-slot-release.test.ts',
  'gate-locks.test.ts',
  'gate-pc.test.ts',
  'gpu-client-reply-token.test.ts',
  'gate.test.ts',
  'idea-claim.test.ts',
  'infra-failure.test.ts',
  'merge-queue-no-laptop-gates.test.ts',
  'merge-queue-optimistic.test.ts',
  'merge-queue-lock.test.ts',
  'nightly-fix-state-pure.test.ts',
  'nightly-precheck-pure.test.ts',
  'pc-gate-load-skip.test.ts',
  'pc-gate-regate-priority.test.ts',
  'pc-gate-unreachable.test.ts',
  'pc-gate-never-cancel-running.test.ts',
  'pc-gate-early-alarm.test.ts',
  'pc-gate-never-miss-two-hours.test.ts',
  'pc-gate-no-stack.test.ts',
  'pc-gate-resolve-by-sha.test.ts',
  'pc-gate-passes-on-main.test.ts',
  'pc-gate-status-corrupt.test.ts',
  'pc-gate-probe-down.test.ts',
  'pc-gate-stale.test.ts',
  'pc-gate-watchdog.test.ts',
  'pc-gate.test.ts',
  'pc-gate-run-record.test.ts',
  'pool-check-next-inflight.test.ts',
  'pool-check-sim-inference.test.ts',
  'pool-next.test.ts',
  'push-alarm-hook.test.ts',
  'pool-check.test.ts',
  'pool-claim-release-on-merge.test.ts',
  'pool-check-next-done-parity.test.ts',
  'pool-queue-depth.test.ts',
  'redmain-state.test.ts',
  'process-scenarios.test.ts',
  'red-triage.test.ts',
  'red-notices.test.ts',
  'redmain-fix-real-git.test.ts',
  'redmain-fix-status.test.ts',
  'redmain-bisect.test.ts',
  'redmain-fix.test.ts',
  'scout-pool-check-each-slug.test.ts',
  'stop-agent-pool-hook.test.ts',
  'wt-sync.test.ts',
];

describe('tests/repo tmpdir ban', () => {
  it('only allowlisted legacy files call tmpdir()', () => {
    const dir = join(process.cwd(), 'tests/repo');
    const bad = readdirSync(dir)
      .filter((n) => n.endsWith('.ts') && n !== 'no-tmpdir-in-tests.test.ts' && !LEGACY_TMPDIR_USERS.includes(n))
      .filter((n) => /\btmpdir\s*\(/.test(readFileSync(join(dir, n), 'utf8')));
    expect(bad, 'use mkdtempSync(join(resolve(".scratch"), ...)) instead of os.tmpdir()').toEqual([]);
  });
});
