---
status: done
sim: no
size: S
added: 2026-12-08
---

# Shrink buildSlots: extract arcadeMeterSlots and arcadeTailSlots

`buildSlots` in src/game/hud/action-bar.ts is 98 lines. Extract module-level `arcadeMeterSlots(arcade, bar)` (Charge, Weather, Dash, Guard, Super) and `arcadeTailSlots(arcade, bar)` (Cleanse, Run), each returning `[SlotInit, label][]`, so it is 90 lines or fewer. Box order unchanged; unit test for `arcadeMeterSlots` label order.
