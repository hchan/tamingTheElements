---
status: done
added: 2026-12-13
priority: high
---

# Fix two red tests/repo pins on main

Removed the `.catch(() => undefined)` in `tests/e2e/support/child-exit.ts` (`Promise.race` already subscribes to the rejection in the same tick) and
dropped the stale `hero-facing-end-shots.spec.ts` entry from the swallowed-catch fixture (its handler already records an annotation). Listed
`tests/repo/ideas-done-added.test.ts` in `IDEAS_PIN_TESTS` (`tools/ci/gate-docs-only.ts`).
Removed the sub-global per-test timeout overrides (30000/60000) in bake-source-hash-args, gen-frame-trace-args and integrate-fx-art-hero-key tests (no-low-test-timeouts).
