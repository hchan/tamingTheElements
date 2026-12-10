---
status: done
priority: low
added: 2026-12-09
---

# Wall hold survives the staleness gate, melee only (wall-hold-stale-gate-durrok-slice)

Twin of ideas/brainstorm/wall-hold-stale-gate-durrok.md. `wallHoldStep` (arcade-movement.ts) no longer applies the ARCADE_AI_STALE_TICKS gate to melee heroes (`a.chargeIn !== -1`); ranged heroes keep it. SIM_VERSION 150. Test: arcade-wall.test.ts "Hard melee wall hold outlives the staleness gate" (durrok at the wall, stale vs fresh give the same move bits); it fails with the gate restored (stale gap 4: 4 vs 0, fresh/stale bits 5 vs 8).

## Balance (arcade, Hard AI level 3, 16 seeds)

- 1v1 all 24 heroes (`--roster full`) after the change: min 40.5% (wispera), max 59.2% (morblass), all inside 40-60%. GO.
- Versus the old arcade-full baseline several heroes moved beyond 5 pp (hyalia +6.9, ishimi -6.0, rokcore -6.0, echo -5.7, vortigal +5.3, wispera -5.2); that baseline predates SIM_VERSION 149 (spawn change), so the delta is not attributable to this slice alone. Re-recorded arcade-full-baseline.json (stalemates 4 -> 1).
- arcade-baseline (default roster) 0.0 pp on every hero; arcade-2v2 0.0 pp on every hero (within 5.0 pp). Neither re-recorded; baseline.json untouched.

## Remaining

- Fiara seeds 1 and 2 live-opponent check still unchecked.
- Ranged wall hold still gated by staleness (deliberate, stalemate escape).
- A melee hold against a permanently idle pinned foe now never ends by stalemate escape (the round timer still ends it).
