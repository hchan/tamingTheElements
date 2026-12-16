---
status: done
added: 2026-12-15
priority: medium
---

# Migrate wall-tuck-shots, water-props-shot and ice-shock-fx off inline rAF waits (batch c)

Replace the inline double requestAnimationFrame promise in these three specs with `frames` from tests/e2e/support/wait.ts and remove them from NOT_YET_MIGRATED in tests/repo/e2e-inline-raf-guard.test.ts.

## Result

Migrated; the guard allowlist no longer lists the three specs. PC run (committed HEAD, 4 passed):
e2e ran on: PC (queue job raw-20261216-020207-short-4a6fdb, short lane, sha 6f5c434 = snapshot of HEAD e447f2d, 2026-12-15T18:05-08:00) -> exit 0
