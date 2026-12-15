---
status: done
added: 2026-12-15
priority: medium
---

# Unit tests for nightly-e2e-helpers

`tools/ci/nightly-e2e-helpers.ts` (split from nightly-e2e.ts) had no direct test. `tests/repo/nightly-e2e-helpers.test.ts` covers ranOnLine, routerTail,
tierSpecs, collectVerdict, status IO (fixtures under `.scratch`), statusProblem and freeResources. No source change.
