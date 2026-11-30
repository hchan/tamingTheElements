---
status: done
sim: no
size: S
parent: titles-on-settings-and-results
added: 2026-11-30
---

# Tour-clear counter and title

Remaining part of titles-on-settings-and-results (the ladder rank row already shipped). The save schema v2 already has `tourClears` but nothing increments it. Increment it once when a World Tour run is won (new module src/game/app/tour-clears.ts, hooked in tour.ts), and show a "Tour: <title>" row on the victory card from `titleForTourClears` in src/ui/screens/titles.ts. No src/core change.
