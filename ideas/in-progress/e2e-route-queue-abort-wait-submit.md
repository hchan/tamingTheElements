---
status: in-progress
added: 2026-12-15
sim: no
size: S
priority: medium
---

# e2e-route-queue abort tests wait for the submit

The two abort tests in tests/repo/e2e-route-queue.test.ts sleep 200 ms, then abort; under load the abort can land before the raw job is submitted. Wait (vi.waitFor) until the fake queue records one submit, then abort.
