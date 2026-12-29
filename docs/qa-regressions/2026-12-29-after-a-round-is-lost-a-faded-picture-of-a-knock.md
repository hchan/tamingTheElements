---
date: 2026-12-29
report: "After a round is lost, a faded picture of a knocked-out hero stays beside that side's bench pictures for the next round (found by the 3v3 look, not owner-reported)"
cause: "At a round end no hero is active, so all of them are drawn as bench chips, one more than after the restart; the Arcade HUD never hid the extra pooled picture (idea [trio-fights-seen-1229](../../ideas/done/trio-fights-seen-1229.md))"
test: "`src/game/hud/hud-portraits.test.ts`"
screenshot: "`.scratch/shots/c-round2-start.png` (before) in the fix worktree"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
