---
status: done
added: 2026-11-30
---

# arcadeBot side offset test

`arcadeBot` (src/game/app/arcade-setup.ts) had no test. Cover: side 1 indexes its heroes from `setup.p1.length`, the foe is the other side's lead and falls back to its own lead when the other team is empty, a 1v1 bot is the lone scripted AI. Test only, non-sim.
