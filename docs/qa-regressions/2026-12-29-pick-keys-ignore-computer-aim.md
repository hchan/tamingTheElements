---
date: 2026-12-29
report: "Against the computer, after choosing the computer's row, Space or gamepad A started the fight (or changed your own team) instead of picking the computer's hero"
cause: "The pick, random and cancel keys always acted on Player 1's team and ignored the aim (idea [versus-computer-hero-pick-keys-1229](../../ideas/done/versus-computer-hero-pick-keys-1229.md))"
test: "`src/ui/screens/roster-view-aim-keys.dom.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
