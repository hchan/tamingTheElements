---
status: done
priority: high
added: 2026-12-30
sim: no
class: bug
size: S
---

# online-hidden-while-cut-1230

Goal: a player who switches tab while either link is cut must still get the hidden-tab wait (30 s). The one "paused" packet
was lost with the link, and a hidden tab draws no frames, so it was never sent again: the visible player's fight ended with
"Connection lost" after 5 to 15 s.

Test: `src/game/app/online-hidden-cut.dom.test.ts` (two real screens on the relay link harness; fails without the fix).

## Outcome

- The online client says the paused word again with each ping while the tab is hidden; the hidden wait still ends at 30 s.
  Test: `src/game/app/online-hidden-cut.dom.test.ts`.
