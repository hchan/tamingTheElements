---
status: idea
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
