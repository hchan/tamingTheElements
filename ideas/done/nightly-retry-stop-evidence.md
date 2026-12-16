---
status: done
added: 2026-12-16
priority: medium
---

# Nightly fix: a stopped classification retry names its router exit, cause class and redacted stderr tail

Three nights (12-08 auth, 12-09 sha mismatch exit 99, 12-16 timeout) ended as the same generic "the retry could not run". `retryStopReason` (tools/ci/nightly-fix-logic-judge.ts) now yields `router exit <code>, cause <queued-never-started|ran-and-timed-out|sha-mismatch|pc-unreachable|pc-busy|auth|router-stopped>` plus a redacted 3-line tail (no host, IP, URL); the status blocker carries it too. Test: tests/repo/nightly-fix-retry-stop.test.ts.
