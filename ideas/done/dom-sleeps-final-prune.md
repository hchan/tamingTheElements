---
status: done
added: 2026-12-15
priority: medium
---

# dom tests: last real sleeps removed

Replace the remaining `setTimeout(r, N<100)` sleeps in training, arcade-setup and arcade-versus dom tests with `flushMacrotask` / `vi.waitFor`, and delete `ALLOWLIST_PENDING_BRANCHES` from tests/repo/dom-no-real-sleeps.test.ts.
