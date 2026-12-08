---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
Files: src/game/app/online-lobby-view.dom.test.ts
---

# Unit tests for the online lobby view helpers

None of the lobby view's 4 exports has a test. Cover pingWord bands and that player-facing words contain no banned terms (Classic, Arcade, ruleset, Capture). Pure test addition: no behaviour change, no src/core edit. Acceptance: the new test passes and fails when the covered behaviour is mutated; `gate:commit` passes.

Progress: 2026-11-29 added src/game/app/online-lobby-view.dom.test.ts (6 tests); each mutation of pingWord bands, hint 0, element names, join code, host/cancel visibility and banned words fails a test.
