---
status: done
added: 2026-11-30
---

# Unit test for tools/sim/ai-variety-summary.ts

`pnpm ai:summary` had no test. Export `describe` and `load`, guard the run-on-import CLI behind a main check, and pin both with a fixture tournament in `tests/repo/ai-variety-summary.test.ts`.
