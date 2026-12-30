---
date: 2026-12-29
report: "Pressing a button to wake a plugged-back gamepad acted at once: Start left the World Tour Board or began a two-player fight, A picked and B removed a hero"
cause: "The Board and the hero picker read a returning pad's first state as new presses (idea [pad-replug-wake-press-1229](../../ideas/done/pad-replug-wake-press-1229.md))"
test: "`src/game/app/board-pad-poll.test.ts`, `src/ui/screens/pick-input.dom.test.ts`"
screenshot: "none"
---

Found by probing with fake gamepads (not owner-reported).
