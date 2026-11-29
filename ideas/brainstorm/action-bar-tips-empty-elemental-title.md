---
status: brainstorm
added: 2026-11-29
---

# slotTip empty title for element 0

sim: no | size: small | blocked-by: none

slotTip({kind:'elemental', element:0}) returns an empty title because ELEMENTAL_NAMES[0] is '' and ?? does not fall back on an empty string (found by action-bar-tips-test). Decide: guard in slotTip (|| fallback) with a test in src/game/hud/action-bar-tips.test.ts, or document that element 0 never reaches it. Files: src/game/hud/action-bar-tips.ts and its test only.
