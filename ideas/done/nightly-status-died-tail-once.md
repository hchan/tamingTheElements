---
status: done
added: 2026-12-01
sim: no | size: S | blocked-by: nightly-status-origin-push-age
---

# Nightly status prints the died tail once

Problem: a died run prints the same 20 log lines twice (collect stderr tail and the died block's tail), burying the cause.

Shape: print the tail once; keep the killed/exit lines. Files: `tools/ci/nightly-status.ts` and a new tests/repo test. Run after nightly-status-origin-push-age (same file).

Test: a fixture status with identical tails renders the tail lines once.
