---
status: done
added: 2026-12-13
priority: low
---

# Dedupe the ARENA_READY const in e2e specs

Five specs (app-flow, display-size, perf, battle-teardown, arena-smoke) each defined a weaker local `ARENA_READY` without `viewsReady()`.
They now import the shared one from `tests/e2e/support/wait.ts`; `tests/repo/e2e-arena-ready-single-def.test.ts` guards against a new local copy.
