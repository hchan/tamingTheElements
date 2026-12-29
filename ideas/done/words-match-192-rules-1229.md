---
status: done
added: 2026-12-29
priority: medium
sim: no
class: docs
---

# Check player-facing words against the SIM_VERSION 192 rules

SIM_VERSION 192 changes the Run boost and stun break, the rest between tags, shots at walls, time over and sudden death, and some hero life. Every sentence a player can read about those rules should be true under it.

## Outcome

No false sentence found, so no game text changed. Compared with the sim code: the Help lessons and controls, the Board help page, the Run and ability descriptions, Guide status cards, run refusals and stun lines, round and match cards, announcements and hero life figures (read from data).

Tests that pin the changed rules and their words: `src/core/data/text-ids.test.ts`, `src/ui/screens/help-run-lessons.test.ts`, `src/game/scenes/run-refusal.dom.test.ts`, `src/core/sim/systems/arcade/run.test.ts`, `src/core/sim/systems/arcade/sudden-death-time-over.test.ts`, `src/game/scenes/board-fight-runner.test.ts`.

When `MINION_AREA_HITS_ON` is switched on, the Mote Swarm line in `src/core/data/text-ids.ts` must stop saying that a Tidal Wave passes over the swarm.
