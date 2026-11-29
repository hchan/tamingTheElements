---
status: brainstorm
added: 2026-11-29
---

# Unit test for trapNote and elementalNote in action-bar-tips.ts

sim: no | size: small | blocked-by: none

src/game/hud/action-bar-tips.ts is only touched by action-bar-gap.test.ts. Add src/game/hud/action-bar-tips.test.ts for trapNote, elementalNote and slotTip text (ready, cooling, active, max stacks, run-away slot). Cover each exported function's normal and edge cases, and mutate one branch to prove a test fails. No source change unless a bug is found (then record it in the report). Do not touch tools/ci/*.json or any file under src/core.
