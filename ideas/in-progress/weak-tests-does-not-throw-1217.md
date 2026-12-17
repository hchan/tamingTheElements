---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# Strengthen four "does not throw" tests

Four tests only asserted `not.toThrow()`. Each now also asserts the observable effect: the ledger row read back
(`tests/repo/clean-tree-test.test.ts`), `finish()` undefined after an invalidated second world
(`src/game/replay/playtest-recorder.test.ts`), the frost-rim filter calls and debug message (`src/game/fx/frost-rim.test.ts`),
and the `setItem` call count (`src/game/platform/survival-best.test.ts`). Tests only.
