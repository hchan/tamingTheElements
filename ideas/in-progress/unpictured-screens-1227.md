---
status: in-progress
added: 2026-12-27
priority: medium
sim: no
size: S
---

# unpictured-screens-1227

Goal: several screens changed recently and were never looked at in a real browser. Take real-game screenshots, look at them, and
fix what a player would notice (overlap, clipped or unreadable text, wrong or stale words). Finding nothing wrong is a valid
result.

Screens: World Tour fight mid-fight; 3v3 Versus fight with status chips; results page after a 1v1 loss and the two-player results
page; the paused Bonus Stage; the "not saved" storage notice during a live match; the Board section of Help, with its stated
controls checked against the code.

Background: [fight-screen-overlap-sweep-1224](../done/fight-screen-overlap-sweep-1224.md),
[board-help-section-1224](../done/board-help-section-1224.md),
[saved-progress-truth-check-1224](../done/saved-progress-truth-check-1224.md),
[fight-interruptions-leftovers-1224](../done/fight-interruptions-leftovers-1224.md).

Acceptance: each screen listed with its result; each fix has a unit or dom test that fails on the old code.
