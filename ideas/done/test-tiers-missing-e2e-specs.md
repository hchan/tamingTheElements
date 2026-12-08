---
status: done
added: 2026-11-28
---

# test-tiers.json missing e2e specs

`tests/repo/test-tiers.test.ts` "has a per-file tier for every e2e spec" failed: `tour-windup.spec.ts` and `training-live.spec.ts` had no entry in `tools/ci/test-tiers.json`.

Shipped: added `tour-windup.spec.ts` as P1 (Tour feature, like tour-hour/tour-win) and `training-live.spec.ts` as P2 (sibling `training-panel.spec.ts` is P2) (2026-11-28).
