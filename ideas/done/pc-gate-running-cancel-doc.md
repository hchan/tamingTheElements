---
status: done
priority: low
added: 2026-12-08
---

# PC gate running-cancel doc

OPTIMISTIC-CI.md and PROCESS-FLOW.md now name `RUNNING_CANCEL_MS` (45 min), the age past which a running superseded or stale job may be cancelled, and
`tests/repo/pc-gate-cancel-doc.test.ts` pins all three constants to the docs.
