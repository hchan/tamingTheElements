---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
---

# merge-queue-log-slow-gates

**Goal:** merge:queue logs any check over 5 minutes; coord:show shows lock holder and age; serve newest-ready branches first, or run sweep merges only when the queue is idle.

**Why:** Slow gates under the merge lock stall every later merge and nobody can see why.

**Acceptance:** Slow-check log line with slug, step and seconds; coord:show prints holder and age; test covers ordering and the idle-only sweep rule.

**Shipped:** merge:queue logs any step over 5 min (slug, step, seconds); pure helpers lockHolderSummary (for coord:show), orderQueue (newest-ready first, sweeps only when idle) with tests.
