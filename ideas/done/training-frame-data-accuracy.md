---
status: done
added: 2026-11-29
priority: medium
---

# training frame data accuracy

sim: yes (cast-phase trace in src/core; changes the sim, so a separate sim brief) | size: medium | blocked-by: night NOT PUSHED rule (no sim change until pushed)

The Training readout (src/game/app/training-frame-data.ts) estimates startup = delayAfterAttackTicks, active = durationTicks (min 1), recovery = cooldown minus those. Melee wind-up, projectile travel and per-character cast animations are not in the ability data, so Startup is 0 for most moves. A real readout needs a sim-side or view-side cast-phase trace (src/core, so a separate sim brief). Also: the panel shows frame data only for team 0 action-bar slots (abilities, not Dash/Guard).

## Progress

- 2026-11-29 (training-frame-data-n/a): view-only slice done. `FrameData.startupKnown` is false when the ability has no `delayAfterAttackTicks`; the readout prints `Startup n/a` instead of a false `0f`. Still open: the sim-side cast-phase trace and Dash/Guard slots (sim brief, blocked while the night is NOT PUSHED).

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice: the sim cast-phase trace for true startup frames was closed as won't-do ([training-frame-data-sim-cast-phase](../done/training-frame-data-sim-cast-phase.md); the measured trace table in tests/repo/frame-trace-table.test.ts covers startup without a src/core change).

## Remaining (2026-12-10, training-frame-data-cast-trace-slice)

Done without a sim change: tools/gen/gen-frame-trace.ts now also measures slot-1 (Cmd.secondary) casts; the table and readout cover non-basic moves with a measured hit. Left: self-buff moves (no hit event) still use the estimate; slots 2+ are not traced. No src/core change, no flag. (Corrected 2026-12-10: the slots 2+ claim is wrong, see the Remaining below.)

## Remaining (2026-12-10, training-frame-data-buff-trace-slice)

Self-buff casts are now measured (ideas/done/training-frame-data-buff-trace-slice.md). Heals at full health now start from a half-health caster (ideas/done/frame-trace-heal-at-full.md). Corrected (ideas-triage-close-15): the earlier "abilities in slots 2+ are not traced" was wrong. Every hero has exactly 2 ability slots (`CHARACTERS[..].abilities`), and tools/gen/gen-frame-trace.ts traces both (slot 0 `Cmd.primary`, slot 1 `Cmd.secondary`). Elemental and Trap casts are now watched by `LastCastTracker` ([training-frame-data-elemental-trap-rows](../done/training-frame-data-elemental-trap-rows.md)). Cleanse is a water elemental, so the elemental row covers it (there is no separate `Cmd.cleanse` row to add). Run Away / Run Towards is now watched too ([training-frame-data-run-row](../done/training-frame-data-run-row.md)).
## Triage 2026-12-10 (ideas-triage-close-14)
Shipped: view-only `Startup n/a` (2026-11-29), Dash/Guard and the foe line ([training-frame-data-dash-guard](../done/training-frame-data-dash-guard.md)), the measured trace table ([training-frame-data-trace-slice](../done/training-frame-data-trace-slice.md)), slot-1 casts ([training-frame-data-cast-trace-slice](../done/training-frame-data-cast-trace-slice.md)), and a buff-trace slice (buff rows in the readout; another builder, branch not yet on main when checked). Truly left: slots 2+ are not traced, and a sim-side cast-phase trace for true startup frames (sim brief, no src/core change until the night is pushed). Self-buff moves are covered by the buff-trace slice once it merges.

## Closed (2026-12-10)

Shipped slices: [readout](../done/training-frame-data-readout.md), [trace-slice](../done/training-frame-data-trace-slice.md),
[buff-trace-slice](../done/training-frame-data-buff-trace-slice.md), [cast-trace-slice](../done/training-frame-data-cast-trace-slice.md),
[elemental-trap-rows](../done/training-frame-data-elemental-trap-rows.md), [run-row](../done/training-frame-data-run-row.md),
[dash-guard](../done/training-frame-data-dash-guard.md). The "slots 2+" item was corrected in triage (every hero has 2 slots, both traced).
Remaining optional sim-side item filed as [training-frame-data-sim-cast-phase](../done/training-frame-data-sim-cast-phase.md).

## Outcome

All slices shipped; the sim cast-phase item is closed as won't-do. Test: `tests/repo/frame-trace-table.test.ts` (measured trace table behind the Training readout), plus `tests/repo/frame-trace-buff-deterministic.test.ts` and `tests/repo/frame-trace-heal.test.ts`.
