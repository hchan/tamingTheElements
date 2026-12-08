// Shared by the disk-guard tests: the child env minus every knob disk-guard.sh reads, so a shell that exports one
// (DISK_GUARD_DRY_RUN above all: it forces a dry run, so nothing is removed) cannot leak into a case.
const KNOB = /^(DISK_GUARD_.*|T[1-7]_GB|FLOOR_GB|FINISHED_MIN|IDLE_MIN|LOCK_LIVE_MIN|PRUNE_.*|WT_CAP|RATE_GB|FAKE_RC|FREE_AT|EMPTY)$/;

export function hermetic(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !KNOB.test(k)));
}
