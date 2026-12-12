---
status: idea
priority: medium
added: 2026-12-12
sim: no
size: S
blocked-by: after 02:00 push (merge-queue* frozen)
---

# merge-lock-reclaim-log

Goal: rearch-lease-system's last OPEN slice 2b-3 (merge-queue). The merge lock already goes through lease-backed gate-locks, so the slice is the reclaim log: both callers (withMergeLockAsync at merge-queue.ts:119, withMergeLock at nightly-fix-land.ts:63) pass `log` in their GateLockOptions (merge-queue-pure.ts spreads it through, no edit there) appending timestamped reclaim reasons to `<tte-locks>/merge-lease.log` plus stderr, as cpu-slot does (cpu-slot.ts:253).

Files: tools/ci/merge-queue.ts, tools/ci/nightly-fix-land.ts, tests/repo/merge-queue-lock.test.ts

Test: in merge-queue-lock.test.ts, a stale merge lock (dead pid) taken through withMergeLock with a log option records one reclaim reason; a source check that both callers pass `log`. Fails on current code.

Acceptance: gate:fast green; rearch-lease-system's last OPEN line marked DONE and that idea moved to ideas/done.
