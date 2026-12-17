---
status: done
priority: low
added: 2026-12-10
---

# Measure the dark fire-burn terrain flag (measure only, no retune)

Slice C fire half of [archon-terrain-rules](../in-progress/archon-terrain-rules.md): `TERRAIN_FIRE_BURN_ENABLED` (src/core/sim/arcade-numbers.ts)
gives a non-fire hero standing on a fire patch the existing burning over-time status. Burning needs `withOverTime`, which the
tournament harness does not set, so the CONTROL is withOverTime alone and the TEST is withOverTime plus the flag. Both edits were
local only (`withOverTime: true` added to the Arcade flags in tools/sim/run-match-sim.ts; the flag flipped in a scratch copy of
arcade-numbers.ts) and reverted; `git diff main -- src tools` is empty. Nothing committed to src/ or tools/.

All numbers below are measurements (balance:compare, Arcade, Normal AI `aiLevel` 3, scripted agents, seed 1), same seeds for control
and test, deterministic per seed. Run through one `cpu:slot` hold with `TTE_CPU_LOAD_WAIT=1 TTE_CPU_SLOT_NO_CANCEL=1
TTE_CPU_SLOT_TIMEOUT_MS=14400000 TTE_CPU_LOAD_TIMEOUT_MS=14400000`; the inner command lines (run in this order):

    tsx tools/sim/balance.ts --ruleset arcade --roster full --out ctl1v1.json                  # 24 heroes, 16 seeds, 4416 matches
    tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 12 --out ctl2v2.json   # 12 seeds, 3312 matches
    (flag TERRAIN_FIRE_BURN_ENABLED = true in the scratch copy)
    tsx tools/sim/balance.ts --ruleset arcade --roster full --out test1v1.json
    tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 12 --out test2v2.json

(Two earlier attempts were discarded: `cpu-slot` ran its 30 min timeout fallback instead of the sim, so they measured nothing.)

## Dilution

The stage is drawn per match (`1 + rng.int(4)`: fire, water, earth, air), so the fire-burn path can only run on fire stages, about
25% of matches (estimate from the draw, not counted), and only for a non-fire hero standing on a patch. A whole-tournament shift of
x pp is therefore roughly 4x on a fire-stage match (estimate).

## Control is already out of gate (withOverTime alone)

Not caused by the flag, but it decides how the gate reads:
- 1v1: range 39.7% (treenoc) to 66.3% (lavax); lavax 66.3, ouroth 61.4 are over 60, treenoc 39.7 and abyssor 39.9 under 40. This is the
  known withOverTime burning drift ([overtime-control-drift-split-measure](overtime-control-drift-split-measure.md)).
- 2v2: range 41.7% (cyclonius) to 62.0% (glimmaw).

## Flag ON versus control

- 1v1 (24 heroes, pp vs control): tiny. Largest ouroth +1.4, umbrel +1.3, echo -1.1, morblass +1.1, nykra -1.1, rokcore +1.1,
  vortigal -1.1, abyssor +1.1; the rest within 0.8. Range 39.4% (treenoc) to 65.8% (lavax). Stalemates 2 to 1. The flag moves no
  hero by more than 1.4pp (noise at 16 seeds is a few pp, estimate), so the 1v1 effect is neutral.
- 2v2 (pp vs control): ishimi +7.2 (46.4% to 53.6%), hyalia +3.7, morblass -3.6, ouroth -3.3, curomo +2.9, cyclonius -2.9,
  glimmaw -2.6, pax -2.5; rest within 1.8. Range 38.8% (cyclonius) to 59.4% (glimmaw).

## Gates

- 1v1 every hero 40-60%: FAIL, but only through the control (lavax, ouroth over; treenoc, and abyssor in the control, under). The flag
  itself changes no hero by more than 1.4pp and flips no hero across a gate except abyssor 39.9 to 41.0 (better).
- 2v2 every hero within 5.0pp: FAIL by one hero, ishimi +7.2pp. 12 seeds, so a 7pp swing is partly noise (estimate; ishimi has the
  largest control-versus-baseline wobble too), and no repeat on other seeds was run.

## Verdict: NO-GO (hold the flag false)

NO-GO on the strict gate: 2v2 ishimi +7.2pp, and 1v1 is not in gate with withOverTime alone, so the flag cannot go live before the
over-time burning drift is retuned. On the evidence the flag itself is close to neutral (1v1 within 1.4pp everywhere, diluted to about
25% of matches), so it is a safe candidate once withOverTime is balanced; re-measure the 2v2 ishimi swing with more seeds (for example
`--seeds-2v2 32`) at that point. No retune, no flip, no SIM_VERSION bump, no golden or baseline re-record.
Raw logs were in the worktree `.scratch/` (ctl/test x 1v1/2v2 json).
