---
status: done
added: 2026-12-07
sim: no
size: S
---

# gpu:remove: real two-process follower-race test

## Problem

The follower-race test for gpu:remove patches queue_lock instead of running two real processes, so it does not prove the lock works across processes.

## Proposed fix

Add a test that starts two real processes racing on gpu:remove.

## Test

Two-process test: exactly one remove wins the lock, the follower waits or reports, and no queue entry is lost.

## Outcome (2026-12-07)

Added Remove.test_two_process_follower_present_at_lock_time_is_refused and test_two_process_without_follower_removes_after_lock_release in tools/gpu-queue/test_ctl.py: the test process holds queue.lock (real flock) while a child process runs `remove --yes` (it prints CHECKED after its pre-lock checks); a follower is added, the lock released, the child exits 2 with the dir intact (meta.json and sub/f present). Without a follower it exits 0 and the dir is gone. Waits are bounded select/communicate, no sleeps.
