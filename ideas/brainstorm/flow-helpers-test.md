---
status: brainstorm
added: 2026-11-29
---

# Unit test for src/game/app/flow-helpers.ts

sim: no | size: small | blocked-by: none

flow-helpers.ts (slugOf, toCoreSetup, toOutcome) has only a re-export test (flow-reexports.test.ts). Add src/game/app/flow-helpers.test.ts (tests under tests/ must not import src/game). Cover each exported function's normal and edge cases, and mutate one branch to prove a test fails. No source change unless a bug is found (then record it in the report). Do not touch tools/ci/*.json or any file under src/core.
