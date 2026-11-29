---
status: brainstorm
added: 2026-11-29
---

# Invariant test for the CC look tables in src/game/fx/cc-fx-look.ts

sim: no | size: small | blocked-by: none

cc-fx-look.ts has no test. Add src/game/fx/cc-fx-look.test.ts: every CcKind appears once in CC_PRIORITY, BIT values are unique powers of two, every CC_LOOKS word is 8 chars or fewer, every CC_LOOKS shape is in CC_SHAPES, CC_FRAMES excludes CC_LINE_SHAPES, CC_HOLDS covers every kind. Cover each exported function's normal and edge cases, and mutate one branch to prove a test fails. No source change unless a bug is found (then record it in the report). Do not touch tools/ci/*.json or any file under src/core.
