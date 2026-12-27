---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
---

# round-card-fourth-line-one-player-1224

Goal: In a one-player fight a round card with a fourth line ("SUPERS 1") ends below its slab and runs into the action bar's "TEAM" title at 1280x720. The two-player fix (commit 1bca3e7a7: line spacing 0 when there are more than 3 lines) applies only with two local players. Apply it to one player too. Start only once 9fa1befc6 is on main, it edits the same lines.

Files: src/game/hud/round-result-view.ts, src/game/hud/round-result-view.test.ts

Test: a one-player card with four lines gets line spacing 0 (fails first).

Acceptance: a PC picture of a one-player card with "SUPERS 1" shows all lines inside the slab, above the action bar titles.

## Progress (fight-screen-moves-1224)

Code and the failing-first test are done (`src/game/hud/round-result-view.ts`, `src/game/hud/round-result-view.test.ts`). Only the PC picture is owed. To take it: Versus with seed 7 in manual mode, knock the foe out with a SUPER (which adds "SUPERS 1"), then step until `(await window.__TTE__.arena.rounds()).result.visible` (`rounds()` returns a promise; the card stays 60 ticks).


Outcome (2026-12-27): closed. PC picture at 1280x720, `docs/qa/round-card-supers-1227.png` (scripted one-player fight against the CPU, seed 7, foe knocked out by a super): the card's four lines, "SUPERS 1" last, sit inside the slab and above the action bar titles (about 2 px of slab under the last line). Checked for Fiara and Curomo. No further code change was needed.
