---
date: 2026-12-30
report: "A gamepad plugged in while the two-player hero picker or the World Tour Board was up acted with the button that woke it, and an off-centre axis drifted the Board cursor"
cause: "The Board and the hero picker read a never-seen pad's first state as new presses (idea [pad-first-reading-picker-board-1230](../../ideas/done/pad-first-reading-picker-board-1230.md))"
test: "`src/game/app/board-pad-poll.test.ts`, `src/ui/screens/pick-input.dom.test.ts`"
screenshot: "none"
---

Found by probing with fake gamepads (not owner-reported).
