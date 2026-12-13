---
status: done
added: 2026-12-13
priority: medium
---

# e2e-route-queue-ahead-error

`waitTurn` in tools/ci/e2e-route-remote.ts treated a failed queue-depth query as "nothing ahead", skipping the busy-queue cancel / QueueBusy check. A failed query is now reported on stderr and counted as one job ahead, so the wait limit still applies. Test: tests/repo/e2e-route-queue.test.ts.
