---
status: done
priority: low
added: 2026-12-08
---

# Measure the dark light-cycle and terrain-slow flags (measure only, no retune)

Each flag was flipped ON locally (never committed; `git diff main -- src tools` is empty) and run through `pnpm balance:compare`
(Arcade, normal AI `aiLevel` 3, scripted agents, 16 seeds for 1v1 and 8 for 2v2, seed 1) one run at a time with
`TTE_CPU_LOAD_WAIT=1`. 1v1 used `--roster full` (all 24 heroes, baseline `arcade-full-baseline.json`); 2v2 used `--team-size 2`
(`arcade-2v2-baseline.json`). Gate: 1v1 all 24 heroes in 40-60%; 2v2 every hero within 5.0pp of baseline.

## Controls (flags off, same seeds)

Both controls reproduce their committed baselines exactly (every delta +0.0pp; the sim is deterministic per seed). 1v1 control
range 41.3% (treenoc) to 57.9% (morblass), so the control passes the 40-60% gate. 2v2 control range 40.2% (cyclonius) to 57.6% (wispera).

## Does the harness exercise the changed paths?

- Terrain: yes, on half the matches. `terrain-layout.ts` draws the stage per match (`1 + rng.int(4)`: fire, water, earth, air), so
  the slow path (`terrainSpeedPm`, stages 2 and 4 only) runs on about half of the matches; fire and earth stages are unchanged
  by this flag. Not vacuous, but diluted to about 50% of matches (estimate from the draw, not counted).
- Light cycle: yes, on every match. The phase is a pure function of `gameTick` (1500 ticks per half cycle, day first) and applies to
  all hits, independent of stage. The harness plays Normal AI only (World Tour level 1-5 variety is not covered).

## Light cycle ON (LIGHT_CYCLE_ENABLED = true)

- 1v1 (24 heroes): NO-GO. pax 39.4% (control 44.3%) and treenoc 37.5% (control 41.3%) fall under 40%. Largest moves: ishimi -4.9pp,
  pax -4.9pp, sindarosa +4.1pp, echo +4.0pp, treenoc -3.8pp. Range 37.5% to 59.1% (sindarosa).
- 2v2: NO-GO. Seven heroes beyond 5.0pp: treenoc -8.2pp, vortigal -8.2pp, abyssor +7.6pp, curomo +7.1pp, ishimi +7.0pp, quarrak -6.5pp,
  rokcore -5.4pp.
- Verdict: NO-GO.

## Terrain slow ON (TERRAIN_SLOW_ENABLED = true)

- 1v1 (24 heroes): NO-GO by a hair. treenoc 39.9% (control 41.3%) is under 40%; also ishimi -5.7pp from baseline (FAIL of the
  5.0pp compare, not part of the 40-60 gate). Range 39.9% to 58.7%.
- 2v2: NO-GO. ouroth +9.8pp (50.5% to 60.3%) is the only hero over 5.0pp; the next largest are ishimi +4.3pp and kindrel +3.8pp.
- Verdict: NO-GO (the 1v1 miss is 0.1pp, which is inside the sampling noise of 16 seeds, but the 2v2 ouroth move is not).

## Noise

Per-hero win rates come from 16 seeds (1v1) or 8 seeds (2v2) per pairing; a one-seed flip moves a hero by a few points. The
estimate (not measured here) is that single-hero moves under about 3-4pp are within noise; the 2v2 jumps of 7-10pp and the
light-cycle 1v1 drop of two heroes under 40% are larger than that. No repeat on other seeds was run.

## Decision

Both flags stay parked behind their flags (false). No retune, no flip, no SIM_VERSION bump, no golden or baseline re-record.
A retune of `LIGHT_FAVOUR_PM` or `TERRAIN_SLOW_PM` (both estimates) would be a separate idea; raw logs were in the worktree
`.scratch/` (off/light/terr x 1v1/2v2).
