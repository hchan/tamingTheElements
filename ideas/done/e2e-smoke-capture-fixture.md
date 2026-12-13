---
status: done
added: 2026-12-13
priority: medium
---

# Adopt the failure-capture fixture in smoke.spec.ts

docs/TESTING.md says specs import `test` and `expect` from tests/e2e/support/test.ts (attaches console.txt and tte-state.json on failure);
no spec did. `tests/e2e/smoke.spec.ts` now does, pinned by `tests/repo/e2e-capture-fixture-adopted.test.ts`. Other specs are not migrated here.
