---
status: idea
---
# PC queue priority: hardening (review minors)

From review of pc-queue-red-retry-high-priority:
- ctl.py `cmd_submit_raw`: `pq add` plus `jump_queue` is not under a lock; two concurrent submits can interleave. Take the existing flock (as the watchdog lock) around add, write_meta and jump.
- pc-gate.ts: `gateWasRed` is `redSince !== null`, so every resubmit while main stays red is high. Narrow to the first resubmit after a red if routine jobs get starved in practice (the 30 min age cap bounds it).
- Wire the nightly fix loop to set `TTE_PC_PRIORITY=high` for its spec reruns.

Test: extend tools/gpu-queue/test_ctl.py (concurrent submit) and tests/repo/pc-gate-priority.test.ts.
