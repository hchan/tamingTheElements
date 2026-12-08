---
status: done
added: 2026-12-01
sim: no | size: S
---

# PC job server ctl.py: reviewer Majors from the load review

Owns only tools/gpu-queue/ctl.py and test_ctl.py.

1. reap_queued: the 15-min follower-idle reap cancels `--detach` jobs (no poller). Mark detached in meta at submit; idle reap only for non-detached; detached fall under the 3 h stale cap.
2. cancel_queued/reap_queued/admit_top run from watchdog_tick without queue_lock on a stale pq_state: take queue_lock per step, re-read state and meta inside, cancel only if still Queued.
5. find_dup / REUSE_H: reuse of a 12 h green must honour `--force` and never apply to kind=flake.
6. cmd_cancel: followers keyed per owner; one Ctrl-C cancels a job another run still waits on. Refcount followers per submit; cancel the key job only at 0.
7. admit_top `pq start` failure invisible: log return code, show "top job held" in status; on paused group fall back to resuming the group only when thermal/RAM floor checks pass.
