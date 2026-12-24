---
status: in-progress
added: 2026-12-24
priority: medium
class: bug
sim: no
size: S
---

# Training panel and replay viewer readouts

Five oddities seen in screenshots and code reading. Each is reproduced by a failing test before it is fixed; display code only.

1. Training frame data: the Dash row totals 18f while the dash cooldown is 30 ticks.
2. Frame data: a Super's startup and a weather's recovery say n/a although the sim data may define them.
3. Training input history may count time while the game is paused.
4. Training with infinite meter: "Super not ready" beside "SUPER READY" right after a Super.
5. Replay viewer bar repeats the state ("Paused 2x" twice).
