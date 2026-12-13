---
status: done
added: 2026-12-13
priority: low
---

# E2E shared two-frame rAF helper

`frames(page)` now lives in `tests/e2e/support/wait.ts`; `facing-shots.ts` `raf` re-exports it and three specs (a11y-trap, ability-fx, arcade-charge) use it.
`tests/repo/e2e-inline-raf-guard.test.ts` fails on any new inline copy and keeps an allowlist of the 111 specs not yet migrated; migrate a spec by importing `frames` and removing it from the list.
