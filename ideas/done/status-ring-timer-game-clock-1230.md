---
status: done
added: 2026-12-30
priority: medium
class: bug
Sim: no
---

# status-ring-timer-game-clock-1230

The timer arc on the feet rings (slow, speed, freeze) and the low-time blink of the rings and status loops measured the time left
against the world tick. Status end ticks are on the game clock, which hit-stop, super freezes and KO slow motion hold, so after a
few hits the arc drained early (to empty) and effects blinked as about to end while they still had their full time.

## Outcome

`status-ring-view.ts` and `status-fx-view.ts` take the time left from `RenderView.gameClock`; animation still runs on the view tick.
No sim change. Test: `src/game/fx/status-timer-real-clock.dom.test.ts` (a real bot fight).

Not changed: the SILENCED line, the daze/ice "half/immune" chips and the crowd-control cues have the same mismatch, but they exist
only with the crowd-control flag, which players cannot turn on.
