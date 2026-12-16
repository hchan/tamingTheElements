---
status: done
added: 2026-12-15
priority: medium
---

# Migrate board-demo-shot, hit-juice-shot and idle-aura-shots off inline rAF waits (batch b)

Replace the inline double requestAnimationFrame promise in these three specs with `frames` from tests/e2e/support/wait.ts and remove them from NOT_YET_MIGRATED in tests/repo/e2e-inline-raf-guard.test.ts. Batch c follows.

## Result

Migrated; the guard allowlist no longer lists the three specs. PC run (committed HEAD, 6 passed):
e2e ran on: PC (queue job raw-20261216-015014-short-022c19, short lane, sha 14b9022 = snapshot of HEAD 62c78d4, 2026-12-15T17:52-08:00)
