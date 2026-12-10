---
status: done
priority: low
added: 2026-12-09
---

# Wall hold survives the staleness gate, melee only (wall-hold-stale-gate-durrok-slice)

Twin of ideas/brainstorm/wall-hold-stale-gate-durrok.md. `wallHoldStep` (arcade-movement.ts) no longer applies the ARCADE_AI_STALE_TICKS gate to melee heroes (`a.chargeIn !== -1`); ranged heroes keep it. SIM_VERSION 150. Test: arcade-wall.test.ts "Hard melee wall hold outlives the staleness gate" (durrok at the wall, stale vs fresh give the same move bits); it fails with the gate restored (stale gap 4: 4 vs 0, fresh/stale bits 5 vs 8).

## Balance (arcade, Hard AI level 3, 16 seeds, gems ON after merging main at SIM_VERSION 151)

- Before (main 149, gems off, old baseline): 40.5-59.2%. After on the merged tree: 1v1 all 24 heroes 42.1% (treenoc) to 58.2% (morblass), durrok 50.5%; all inside 40-60%. GO.
- 2v2 (`--team-size 2`): 0.0 pp on every hero vs the recorded baseline, stalemates 0 -> 0. Default arcade 1v1 compare: no FAIL, stalemates 2 -> 2; not re-recorded. baseline.json untouched.
- arcade-full-baseline.json re-recorded (the full-roster Hard compare moved beyond 5 pp for several heroes against the pre-merge file, which also predates SIM_VERSION 149/151, so not attributable to this slice alone).
- SIM_VERSION 152 (main 151; Ouroth also claims 152 and merges first, so this renumbers to 153 then).

## Remaining

- Fiara seeds 1 and 2 live-opponent check still unchecked.
- Ranged wall hold still gated by staleness (deliberate, stalemate escape).
- A melee hold against a permanently idle pinned foe now never ends by stalemate escape (the round timer still ends it).
