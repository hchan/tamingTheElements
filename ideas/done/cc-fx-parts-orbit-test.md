---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
Files: src/game/fx/cc-fx-parts.test.ts
---

# Tests for addOrbit and CC_LINE_STRIDE

Low value but cheap. Pure test addition: no behaviour change, no src/core edit. Acceptance: the new test passes and fails when the covered behaviour is mutated; `gate:commit` passes.

Progress (2026-11-29, stale sweep): shipped; see the merge commit for (cc-fx-parts-orbit-test) on main.
