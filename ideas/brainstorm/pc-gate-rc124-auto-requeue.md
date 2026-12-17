---
status: idea
added: 2026-12-17
priority: medium
---
# PC gate rc=124 (timeout) auto-requeue

A PC gate job that ends rc=124 on a saturated PC has no failing test, but it is shown like a result and waits for a human to rerun it (mq-add result report, 2026-12-17: 1564 s then rc=124).

Goal: `pc:gate` / `check:builder --pc-only` treat rc=124 as "rerun", requeue once automatically when the queue is shorter, and print `timeout, requeued` instead of a verdict.
Test: a unit test feeding a rc=124 result and expecting a requeue, not a red.
