---
status: done
priority: low
added: 2026-12-12
---

# Re-measure the dark fire-burn terrain flag against the live baseline (measure only)

Re-run of [terrain-fire-burn-measure](terrain-fire-burn-measure.md) (NO-GO on 2026-12-10, mainly because its withOverTime control was out of gate).
Burning is now live in Arcade (SIM_VERSION 159) and the Arcade baselines are re-recorded (SIM_VERSION 163), so the control is simply the
current baseline. Slice C fire half of [archon-terrain-rules](../in-progress/archon-terrain-rules.md).

Method (measurement): `TERRAIN_FIRE_BURN_ENABLED = true` in a scratch edit of src/core/sim/arcade-numbers.ts, reverted before commit
(`git diff main -- src tools` is empty); `balance:compare` (tools/sim/balance.ts), Arcade, same seeds as the baselines (default seeds, not
`--seeds-2v2 N`), one `cpu:slot` hold with `TTE_CPU_LOAD_WAIT=1 TTE_CPU_SLOT_NO_CANCEL=1 TTE_CPU_SLOT_TIMEOUT_MS=14400000
TTE_CPU_LOAD_TIMEOUT_MS=14400000`:

    tsx tools/sim/balance.ts --ruleset arcade --roster full
    tsx tools/sim/balance.ts --ruleset arcade --team-size 2

## Arcade 1v1, 24 heroes (pp vs baseline, tolerance 5 pp)

- Largest moves: umbrel +1.4, nykra -1.6, rokcore +1.1, fiara -0.9, vortigal +0.8, pax -0.8; the rest within 0.7.
- Range 41.6% (abyssor) to 59.0% (sindarosa): every hero inside 40-60%. Stalemates 1 -> 1, timeouts 0 -> 0.
- Style gap findings are report-only and pre-existing.

## Arcade 2v2, 24 heroes (pp vs baseline)

- Largest moves: abyssor -3.3 (48.4 -> 45.1), brazgor -2.2, curomo +2.2, kindrel +2.2, treenoc -2.2; the rest within 1.7.
- All within 5 pp. Range 40.2% (nykra) to 62.0% (zephra). zephra is over 60 but already 62.5% in the baseline (not caused by the flag);
  no hero crosses the 40-60 band because of the flag. Stalemates 0 -> 0, timeouts 0 -> 0.
- The 2026-12-10 ishimi +7.2 pp swing did not reproduce (ishimi +1.6 now; that run used 12 custom seeds).

## Verdict: GO (flip with a SIM_VERSION bump)

Every hero is within the 5 pp tolerance in both modes, no stalemate or timeout change, and no band crossing caused by the flag (the one
2v2 hero over 60, zephra, is a baseline condition). Flipping the flag changes the sim, so the flip needs a SIM_VERSION bump, golden
re-records and an Arcade baseline re-record with a stated reason, done as its own WP. Caveat (estimate): the effect is diluted to about
25% of matches (fire stage only), and the 2v2 run used the baseline seeds, so a `--seeds-2v2 32` repeat before the flip would firm up
the 2v2 numbers. Nothing was flipped, retuned or re-recorded here.
