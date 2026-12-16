---
status: done
added: 2026-12-15
priority: medium
---

# Migrate help-shot, board-power-points-shot and element-marks off inline rAF waits (batch a)

Replace the inline double requestAnimationFrame promise in these three specs with `frames` from tests/e2e/support/wait.ts and remove them from NOT_YET_MIGRATED in tests/repo/e2e-inline-raf-guard.test.ts. Batches b and c follow.

## Result

Migrated; the guard allowlist no longer lists the three specs. PC run (snapshot of the final tree, 4 passed):
e2e ran on: PC (queue job raw-20261216-010957-short-2b19d4, short lane, sha 14d21c3, 2026-12-15T17:18-08:00)
