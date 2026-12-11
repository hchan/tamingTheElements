---
status: done
priority: low
added: 2026-12-08
sim: no | size: small | blocked-by: none
---

# Strict digit validation for e2e retry env

`retryOpts` in `tools/ci/e2e-retry.ts` accepts ' ' (0), '1e9' (unbounded) and '2.7' (floored).
Fix: accept only /^\d{1,3}$/, else the defaults; test in tests/repo/e2e-retry-env-strict.test.ts.
