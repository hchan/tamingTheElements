---
status: done
added: 2026-11-30
---

# Router short-hold minors

Pin two behaviours of `shortHold` in tools/ci/pc-decide.ts: policy mac at PC load 40 is not held by the load rule, and the 600 s cap is one budget per router call shared across retries. Tests in tests/repo/pc-decide-short-hold.test.ts, documented in docs/TESTING.md.
