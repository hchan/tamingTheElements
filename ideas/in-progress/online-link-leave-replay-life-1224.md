---
status: in-progress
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
