---
status: done
priority: medium
class: process
added: 2026-12-23
---

# Weekly rest-tier e2e run fits its wall-clock cap

## Problem

slo:check warned that the 2026-12-20 weekly rest run hit the 7 h wall-clock cap (router exit 124). Since then the run was sharded (`--shard=k/3`, nightly-rest-shard.ts), the full lane uses 3 workers, and many specs were deleted.

## Proposed fix

No code change: it fits. Pin the relation with a repo test so growth fails early.

## Test

tests/repo/weekly-rest-fits-cap.test.ts

## Outcome

Estimate (not a measurement): rest tier today = 125 spec files, 4709 s serial in e2e-durations.json (FULL flags off). With a 3x flag factor (the 12-20 run exceeded 25200 s on 1 worker from 8897 s flags off, so at least 2.8x), 3 shards and 3 workers: about 1570 s (26 min) per shard, against a 25200 s cap (75 % headroom line 18900 s). Even unsharded it would be about 4700 s (1.3 h). Decision: no cap change, no further split. Pinned in tests/repo/weekly-rest-fits-cap.test.ts (3 tests; includes the 12-20 shape failing the same relation).
