---
date: 2026-12-24
report: "Local two-player: Player 2 lets go of Super too early and is told nothing; Player 1's line and the bar headers are drawn over Player 2's boxes"
cause: "`checkSuperHold` called `noteAction` for the local side only, and the notice (y 604) and the group headers (y 625) shared their rows with Player 2's readout (y 582 to 634) (ideas [local-player-2-hold-super-notice](../../ideas/done/local-player-2-hold-super-notice.md), [local-two-player-2-readout-overlapped](../../ideas/done/local-two-player-2-readout-overlapped.md))"
test: "`src/game/scenes/super-hold-notice.test.ts`, `src/game/hud/bar-groups.test.ts`, `tests/e2e/arcade-local.spec.ts`"
screenshot: "`.scratch/shots/after/p2-early-1920x1080.png` (before: `.scratch/shots/before/p2-early-1920x1080.png`) in the fix worktree"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
