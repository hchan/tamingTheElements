---
status: done
added: 2026-11-30
---
# PC queue priority: hardening (review minors)

From review of pc-queue-red-retry-high-priority:
- ctl.py `cmd_submit_raw`: `pq add` plus `jump_queue` is not under a lock; two concurrent submits can interleave. Take the existing flock (as the watchdog lock) around add, write_meta and jump.
- pc-gate.ts: `gateWasRed` is `redSince !== null`, so every resubmit while main stays red is high. Narrow to the first resubmit after a red if routine jobs get starved in practice (the 30 min age cap bounds it).
- Wire the nightly fix loop to set `TTE_PC_PRIORITY=high` for its spec reruns.

Test: extend tools/gpu-queue/test_ctl.py (concurrent submit) and tests/repo/pc-gate-priority.test.ts.

Resolved on main before this WP: queue_lock in ctl.py (1edcccd6e, test_jumps_hold_the_queue_lock_and_do_not_overlap), isFirstRedResubmit (a586bedc0, tests/repo/pc-priority.test.ts), pcRetryEnv in the fix loop (368f8ee80, tests/repo/nightly-fix-pc-priority.test.ts). No code change needed.
