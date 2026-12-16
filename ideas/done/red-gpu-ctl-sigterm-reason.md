---
status: done
added: 2026-12-15
priority: high
---

# Red: gpu-ctl test_sigterm_without_cancel_records_a_named_reason (KeyError 'reason')

PC unit-lane gate:commit on main 95b39de failed only at tests/repo/gpu-ctl-py.test.ts (tools/gpu-queue/test_ctl.py line 933).

Cause: `cmd_run_raw` in tools/gpu-queue/ctl.py installed its SIGTERM handler only after `Popen` and a `write_meta`. A job that signals its parent at once (the test does `kill -TERM $PPID`) under load hit the default SIGTERM action, so no reason was written. A second window: the later `write_meta(m)` of the sid used a stale meta and could erase a reason the handler had just written.

Fix: install the handler before the spawn (a SIGTERM before the session exists is replayed after), and re-read the meta before writing the sid. Test: test_sigterm_right_after_spawn_still_records_the_reason forces the ordering with the TTE_JOBS_RAW_SPAWN_DELAY hook (exit 143 without the fix).
