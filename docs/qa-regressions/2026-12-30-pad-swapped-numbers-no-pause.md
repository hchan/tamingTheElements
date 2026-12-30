---
date: 2026-12-30
report: "After two gamepads came back on each other's numbers in a two-player fight, pulling Player 1's gamepad did not pause"
cause: "A seat took an occupied old number to mean its pad was only left for another (idea [pad-capture-wake-and-swap-1230](../../ideas/done/pad-capture-wake-and-swap-1230.md))"
test: "`src/game/app/pads-swapped-numbers.dom.test.ts`"
screenshot: "none"
---

Found by probing with fake gamepads (not owner-reported).
