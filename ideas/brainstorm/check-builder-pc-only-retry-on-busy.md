---
status: idea
added: 2026-12-17
priority: low
---

# check:builder --pc-only retries once on exit 95 (PC busy)

Exit 95 means the PC was busy and the gate did not run, so builders report "not run" and the merge waits for a human. Retry once through the existing wait helper (bounded, never the Mac) and report 95 only after the retry.

**Acceptance:** a test with a stubbed router returning 95 then 0 exits 0; two 95s exit 95.
