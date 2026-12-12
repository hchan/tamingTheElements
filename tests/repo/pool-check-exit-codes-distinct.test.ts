import { describe, expect, it } from 'vitest';
import { EXIT_BATTERY_LOW } from '../../tools/ci/pool-battery';
import { EXIT_BLOCKED_BY } from '../../tools/ci/pool-check-deps';
import { EXIT_GATE_RUNNING } from '../../tools/ci/pool-check-running-gate';
import { EXIT_CLAIM_LOCK_BUSY } from '../../tools/ci/pool-claim-lock';
import { EXIT_DISK_LOW } from '../../tools/ci/pool-disk';
import { EXIT_STALE_WORKTREE_BASE } from '../../tools/ci/pool-stale-base';
import { EXIT_PACING } from '../../tools/ci/pool-pacing';
import {
  EXIT_DONE, EXIT_FILES_OVERLAP, EXIT_GATED, EXIT_NO_IDEA, EXIT_SHARED_BUSY, EXIT_SIM_BLOCKED, EXIT_SIM_BUSY, EXIT_SIM_NO_LIE,
} from '../../tools/ci/pool-check';

describe('pool:check exit codes', () => {
  it('are all distinct so callers can tell refusals apart', () => {
    const codes: Record<string, number> = {
      EXIT_DONE, EXIT_SHARED_BUSY, EXIT_SIM_BUSY, EXIT_NO_IDEA, EXIT_SIM_BLOCKED, EXIT_DISK_LOW, EXIT_SIM_NO_LIE, EXIT_GATED,
      EXIT_BATTERY_LOW, EXIT_PACING, EXIT_BLOCKED_BY, EXIT_GATE_RUNNING, EXIT_FILES_OVERLAP, EXIT_CLAIM_LOCK_BUSY, EXIT_STALE_WORKTREE_BASE,
    };
    const byValue = new Map<number, string[]>();
    for (const [name, v] of Object.entries(codes)) byValue.set(v, [...(byValue.get(v) ?? []), name]);
    const dupes = [...byValue.entries()].filter(([, names]) => names.length > 1);
    expect(dupes).toEqual([]);
  });
});
