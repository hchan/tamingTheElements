---
status: done
class: bug
added: 2026-12-24
priority: medium
sim: no
---

# Arena hazards, bonuses and weather: what players are told matches the rules

For every arena (fire, water, air, earth and the Eternal Void), compare what the rules do (stage hazards, element floor
patches, cast and ambient weather, day and night, World Tour opening rules) with every place that states it: arena picker,
in-fight chips and labels, spoken lines, Help, Guide, tutorial and stage cards.

Fix text and view only, each with a test that fails without it. No rule changes (nothing under `src/core`); rules problems
go to the leftovers idea with their evidence.

## Outcome

Two gaps fixed in text only. Stage hazards (lava, tide, rockfall, gust) were explained nowhere: Help "Reading the arena" now
lists them with their times, damage and what does not stop them. Nothing said that a cast Weather turns the arena and leaves
it turned: Help and the Guide weather section now say so. Tests: `tests/repo/help-arena-hazards.test.ts` and
`src/ui/screens/help-arena-hazards.dom.test.ts`. Browser run on the PC, 2026-12-24: 5 passed; the Help and Guide texts were viewed and fit. Smaller findings are in
[arena-hazards-weather-leftovers-1224](../brainstorm/arena-hazards-weather-leftovers-1224.md).
