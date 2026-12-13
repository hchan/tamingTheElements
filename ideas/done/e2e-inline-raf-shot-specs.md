---
status: done
added: 2026-12-13
priority: low
---

# Migrate three shot specs to the shared `frames` helper

Replaced the inline double-rAF promise in ability-icons-shot, arcade-gem-burst-shot and arcade-gem-chip-shot with `frames` from tests/e2e/support/wait.ts (same frame counts) and removed them from `NOT_YET_MIGRATED` in tests/repo/e2e-inline-raf-guard.test.ts.
