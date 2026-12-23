---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Trim tests/e2e/trap-art.spec.ts wall time

Owner's top priority is a full e2e run of 30 min or less. Cut the wall time of tests/e2e/trap-art.spec.ts (7 tests; last recorded 175 s for 8 attempts, stale multi-worker figure) by at least 15% without losing behavioural coverage: merged boots, predicate waits instead of fixed waits, fewer redundant steps.
