---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Migrate tag-out-stinger-shot, icicles-fx-shot, super-impact-shot and trap-slime-shot off inline rAF waits (batch d)

Replace the inline double requestAnimationFrame promise in these four specs with `frames` from tests/e2e/support/wait.ts and remove them from NOT_YET_MIGRATED in tests/repo/e2e-inline-raf-guard.test.ts.

## Result

Migrated; no expect removed.
