// Shared by the disk-guard tests: the child env minus every knob disk-guard.sh reads, so a shell that exports one
// (DISK_GUARD_DRY_RUN above all: it forces a dry run, so nothing is removed) cannot leak into a case.
const KNOB = /^(DISK_GUARD_.*|T[1-7]_GB|FLOOR_GB|FINISHED_MIN|IDLE_MIN|LOCK_LIVE_MIN|PRUNE_.*|WT_CAP|RATE_GB|FAKE_RC|FREE_AT|EMPTY)$/;

// Tests poll the tier bodies at 0.1 s (DISK_GUARD_POLL_SEC; production default is 1 s, pinned by disk-guard-exit-status).
export const TEST_POLL_SEC = '0.1';

export function hermetic(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return { ...Object.fromEntries(Object.entries(env).filter(([k]) => !KNOB.test(k))), DISK_GUARD_POLL_SEC: TEST_POLL_SEC };
}
