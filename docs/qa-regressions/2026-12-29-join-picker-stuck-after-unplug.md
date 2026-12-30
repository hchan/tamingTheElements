---
date: 2026-12-29
report: "A friend's gamepad unplugged while they were picking a hero left the Pick your hero box over the running fight, which a gamepad Player 1 could not close"
cause: "The join watcher only stopped reading the missing pad and never cancelled its pick (idea [join-picker-pad-unplugged-1229](../../ideas/done/join-picker-pad-unplugged-1229.md))"
test: "`src/game/app/join-in-pad-unplug.dom.test.ts`"
screenshot: "none"
---

Found by probing with fake gamepads (not owner-reported).
