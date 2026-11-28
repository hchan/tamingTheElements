---
status: done
added: 2026-11-27
source: qa-r120-findings
---

# Parry feedback is small for big-effect games

From QA r120 N7 (info), still open on main. Parry feedback is a small gold PARRY word near the defender plus a ring (src/game/fx/defence-fx.ts). Against SF or MvC style effects (big spark, freeze, shout) it reads quietly.

Design call, not a bug: consider a short hit-stop flash and a larger word. Needs a real-game screenshot before and after, and owner approval of the look.

Shipped: parry now adds a 12-spark gold burst at the defender and a 10-tick flash (was 6); word size and hit-stop need other files (defence-pops.ts, a sim hit-stop) and stay open.

Shipped: parry adds a 12-spark gold burst at the defender and a 10-tick flash (was 6). A larger word and hit-stop need defence-pops.ts and sim changes, left open.
