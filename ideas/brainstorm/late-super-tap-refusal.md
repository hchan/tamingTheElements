---
status: idea
added: 2026-12-24
priority: medium
---

# A tap on Super does nothing in the last 10 s with a full meter

## Problem
Since SIM_VERSION 178 the late hit needs Super held for 30 game ticks (src/core/sim/systems/arcade/super.ts). In that window, with a full meter and the hit unused this round, a tap casts nothing: no late hit and no normal Super. The HUD still says SUPER READY, and `actionRefusal` (src/game/scenes/arena-logic.ts) stays silent because the meter is over one bar. The primary+secondary chord casts nothing there either. Measured headlessly on 2026-12-24 (ideas/done/apocalypse-hold-go-live.md).

## Proposed fix
Pick one: a release before 30 ticks casts a normal Super (sim change, SIM_VERSION bump), or the view shows "Hold Super" when a tap is ignored (no sim change).

## Test
Sim choice: a case in src/core/sim/systems/arcade/apocalypse-hold.test.ts. View choice: a case in the arena-logic test.
