---
status: done
priority: low
added: 2026-12-09
---

# Wall hold survives the staleness gate, melee only, bounded (wall-hold-stale-gate-durrok-slice)

Twin of ideas/brainstorm/wall-hold-stale-gate-durrok.md. `wallHoldStep` (arcade-movement.ts): a melee hero's hold stays on past the 8 s ARCADE_AI_STALE_TICKS gate until ARCADE_AI_WALL_HOLD_MELEE_STALE_TICKS (1200) ticks without an HP change; ranged heroes keep the 8 s gate. SIM_VERSION 153 (Ouroth took 152). An unbounded hold first re-created the nykra vs vortigal clinch stalemate (tests/repo/ai-hard-stalemate-edge-dither.test.ts, 2 seeds red), hence the bound; with it that test is green. Tests: arcade-wall.test.ts "Hard melee wall hold outlives the staleness gate" (fails with the 400 gate restored; a 1300-tick case proves the release).

## Balance (arcade Hard AI level 3, 16 seeds, merged tree with gems on and Ouroth 152)

- Before (main 149, unbounded hold): 40.5-59.2%. After (bounded, merged): 1v1 all 24 heroes 41.6-57.6%, all inside 40-60%; stalemates 2 -> 2.
- 2v2: 0.0 pp every hero, stalemates 0 -> 0. Default arcade compare: no FAIL, stalemates 2 -> 2 (not re-recorded). arcade-full-baseline.json re-recorded (it moved beyond 5 pp against the older file, which predates 149/151/152). baseline.json untouched.

## Remaining

- Fiara seeds 1 and 2 live-opponent check still unchecked.
- Ranged wall hold keeps the 8 s gate (deliberate).
- Against a permanently idle pinned foe the melee hold now lasts 24 s, not 8 s.
