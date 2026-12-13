---
status: done
added: 2026-12-13
priority: high
---

# coord:tick PC job stall signal

The `pc job:` part of the `coord:tick` PC line now adds `STALLED idle Nm` when idle (now - job start - finished test durations - `SETUP_ALLOWANCE_S`) exceeds
max(longest per-test timeout in the log or 420 s, 600 s) + 300 s, and `now <spec> Nm` for the last started, unfinished spec. Pure functions in
`tools/ci/coord-tick-pcjob.ts` (`pcJobStall`, `pcJobStallText`), start time from the pc-gate status file (`runningSince`, else `pendingSince`), tests in
`tests/repo/coord-tick-pcjob.test.ts`. Silent without a start time or log; still one line.
