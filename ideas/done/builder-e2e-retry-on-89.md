---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
---

# builder-e2e-retry-on-89

**Goal:** Auto-retry builder e2e runs when exit 89 (no runner free) clears, with a bounded wait.

**Why:** Builders currently report 89 and stop, leaving specs unrun.

**Acceptance:** Wrapper retries on 89 up to a cap, never switches machine, copies the `e2e ran on:` line; test with a fake router returning 89 then 0.

**Shipped:** tools/ci/e2e-retry.ts bounded retry on exit 89 (TTE_E2E_RETRY_89, default 3, 120s wait) wired into e2e-route.ts; tests/repo/e2e-retry.test.ts.
