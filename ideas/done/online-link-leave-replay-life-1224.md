---
status: done
added: 2026-12-24
priority: medium
sim: no
size: S
class: bug
---

# online-link-leave-replay-life-1224

Three confirmed problems:

1. "Link: poor" can stick for the rest of a match: ticks stalled while the opponent's tab was hidden (an announced pause)
   count against the link grade.
2. In the online match panel the Leave button covers the second line of "Your opponent switched tabs; waiting for them."
3. An imported replay's `lifePm` is not validated (1e9 loads at full life, 0 and -5 at 1, a string gives NaN life).

Acceptance: each fix has a test seen failing first; screenshots of the panel at 1280x720 and 1920x1080. No wire, timeout or
lockstep change; no golden, baseline or SIM_VERSION change; old replays and fixtures still load.

## Outcome

1. Link grade: the session counts `pausedStalls` (stalls of a wait that met an announced pause, local only) and the grade leaves
   them out. Tests: `src/core/net/session-paused-stalls.test.ts`, `src/testing/net/link-quality-paused.test.ts`.
2. Panel order is now link, Leave, status, so nothing sits under the wrapping status line. Test:
   `tests/repo/online-live-panel-order-css.test.ts`. PC screenshots, peer hidden with its frames held:
   `.scratch/shots/online-panel/hidden-1280x720.png`, `.scratch/shots/online-panel/hidden-1920x1080.png` (and `back-*.png`).
3. `lifePm` must be absent or a whole number 0..1000. Test: `src/core/replay/validate-lifepm.test.ts`.

In the headless run the link already read "poor" before the pause (about 60 % of updates stalled on the slow renderer), so the
grade itself was proven by the unit test; the run showed every stall of the hidden stretch counted as paused.
