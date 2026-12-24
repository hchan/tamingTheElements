---
status: done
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

## Outcome

Tests: `src/game/app/training-readout-1224.dom.test.ts` (items 1-3, on the real sim and page) and `src/game/app/replay-viewer.dom.test.ts` (item 5). Each new case failed before its fix.

1. Unclear, not wrong: 18f is the dash's own length. The row now also says "next one after 30f" (`DASH_COOLDOWN_TICKS`).
2. Real. A Super and a weather now show startup 0f (live on the first game tick). Weather recovery shows 16f, marked "during Active" so the total stays the 500f the weather lasts. The 16 is a view copy of core's `WEATHER_RECOVERY_TICKS`, pinned on the sim.
3. Real. The input history and Motion line counted time behind the pause dialog and a hidden tab; the sampler now stops there.
4. Not reproduced. A real-sim probe (seven press patterns over 12000 ticks each) found no tick where a fresh Super press right after a Super is refused with infinite meter on. Left as is.
5. Real. The visible progress no longer repeats the state the status line announces; it carries it only while a message has taken that line.
