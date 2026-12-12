# Dark flags ledger

Plain-language list of every `*_ENABLED` / `*_ON` switch in `src/core` that is currently `false` (a "dark" flag: the feature is built and tested but off in the shipped game). Pinned by `tests/repo/dark-flags-ledger.test.ts`: a false flag missing from the tables below, or a listed flag that no longer exists, fails that test. When you flip a flag to true, remove its row.

How to read it

- **Verdict** is the latest balance measurement (arcade 1v1 all heroes inside 40-60 %, 2v2 every hero within 5.0 pp of the flag-off control). GO means the numbers passed; NO-GO means they did not (or the lever did not work); not measured means no run exists yet. A GO is a measurement, not the decision to ship.
- **Left** is what still has to happen. "Flip" = change the constant. "SIM bump" = raise `SIM_VERSION`. "Goldens" = `golden:record` and `balance:record` with a stated reason in the commit. Any flip that changes play needs all three; the measurement notes say so each time.
- Done notes live in `ideas/done/`; parents in `ideas/brainstorm/` (or done when the parent closed).
- The AI flags (`ARCADE_AI_*_ON`) were measured together with their trap flag, so they share one verdict.

## Signature slot-3 traps and their AI rules

Where the 8-seed 2v2 run was noisy it was redone at 64 seeds. The flip is one brief per pair (data flag plus AI flag) with SIM bump and goldens, and a design call on whether to ship.

| Flag | File | Parent idea | Latest verdict | Done note | Left |
| --- | --- | --- | --- | --- | --- |
| `ASH_MAW_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-sindarosa](../../ideas/brainstorm/signature-slot3-sindarosa.md) | GO (64 seeds, max move abyssor -1.5 pp) | [sindarosa-ash-maw-2v2-64seed](../../ideas/done/sindarosa-ash-maw-2v2-64seed.md) | Flip with `ARCADE_AI_MAW_ON`, SIM bump, goldens, view painter, Help text |
| `ARCADE_AI_MAW_ON` | `src/core/agents/scripted-ai/arcade-maw.ts` | [signature-slot3-sindarosa](../../ideas/brainstorm/signature-slot3-sindarosa.md) | GO (with `ASH_MAW_ENABLED`) | [sindarosa-ash-maw-balance-measure](../../ideas/done/sindarosa-ash-maw-balance-measure.md) | Flip with its trap flag |
| `BRINE_LEECH_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-curomo](../../ideas/brainstorm/signature-slot3-curomo.md) | GO (64 seeds; the 8-seed run said NO-GO) | [curomo-leech-2v2-64seed](../../ideas/done/curomo-leech-2v2-64seed.md) | Flip with `ARCADE_AI_LEECH_ON`, SIM bump, goldens |
| `ARCADE_AI_LEECH_ON` | `src/core/agents/scripted-ai/arcade-leech.ts` | [signature-slot3-curomo](../../ideas/brainstorm/signature-slot3-curomo.md) | GO (with `BRINE_LEECH_ENABLED`) | [curomo-brine-leech-balance-measure](../../ideas/done/curomo-brine-leech-balance-measure.md) | Flip with its trap flag |
| `DUST_DEVIL_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-cyclonius](../../ideas/brainstorm/signature-slot3-cyclonius.md) | GO (Cyclonius +4.2 pp in 2v2, close to the gate) | [dust-devil-balance-measure-followup](../../ideas/done/dust-devil-balance-measure-followup.md) | Flip with `ARCADE_AI_DEVIL_ON`, SIM bump, goldens |
| `ARCADE_AI_DEVIL_ON` | `src/core/agents/scripted-ai/arcade-devil.ts` | [signature-slot3-cyclonius](../../ideas/brainstorm/signature-slot3-cyclonius.md) | GO (with `DUST_DEVIL_ENABLED`) | [cyclonius-dust-devil-balance-measure](../../ideas/done/cyclonius-dust-devil-balance-measure.md) | Flip with its trap flag |
| `GNARLROOT_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-treenoc](../../ideas/brainstorm/signature-slot3-treenoc.md) | GO (1v1 and 2v2 at 64 seeds) | [treenoc-gnarl-balance-measure](../../ideas/done/treenoc-gnarl-balance-measure.md) | Flip with `ARCADE_AI_GNARL_ON`, SIM bump, goldens |
| `ARCADE_AI_GNARL_ON` | `src/core/agents/scripted-ai/arcade-gnarl.ts` | [signature-slot3-treenoc](../../ideas/brainstorm/signature-slot3-treenoc.md) | GO (max move 1.1 pp) | [gnarl-kite-2v2-64seed-followup](../../ideas/done/gnarl-kite-2v2-64seed-followup.md) | Flip with its trap flag |
| `GRAVE_TUSKS_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-pax](../../ideas/brainstorm/signature-slot3-pax.md) | GO (64 seeds; the 8-seed NO-GO was noise) | [pax-tusks-2v2-64seed](../../ideas/done/pax-tusks-2v2-64seed.md) | Flip with `ARCADE_AI_TUSKS_ON`, SIM bump, goldens |
| `ARCADE_AI_TUSKS_ON` | `src/core/agents/scripted-ai/arcade-tusks.ts` | [signature-slot3-pax](../../ideas/brainstorm/signature-slot3-pax.md) | GO (with `GRAVE_TUSKS_ENABLED`) | [pax-tusks-balance-measure](../../ideas/done/pax-tusks-balance-measure.md) | Flip with its trap flag |
| `LAVA_CRACK_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-lavax-dark](../../ideas/done/signature-slot3-lavax-dark.md) | GO (1v1 and 2v2, 8 seeds; no 64-seed rerun) | [lavax-lava-crack-balance-measure](../../ideas/done/lavax-lava-crack-balance-measure.md) | Flip with `ARCADE_AI_LAVA_ON`, SIM bump, goldens |
| `ARCADE_AI_LAVA_ON` | `src/core/agents/scripted-ai/arcade-lava.ts` | [signature-slot3-lavax-dark](../../ideas/done/signature-slot3-lavax-dark.md) | GO (with `LAVA_CRACK_ENABLED`) | [ai-lava-crack-rule](../../ideas/done/ai-lava-crack-rule.md) | Flip with its trap flag |
| `RIME_URCHIN_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-morblass](../../ideas/brainstorm/signature-slot3-morblass.md) | GO (64 seeds, max durrok +3.8 pp) | [morblass-rime-urchin-2v2-64seed](../../ideas/done/morblass-rime-urchin-2v2-64seed.md) | Flip with `ARCADE_AI_URCHIN_ON`, SIM bump, goldens |
| `ARCADE_AI_URCHIN_ON` | `src/core/agents/scripted-ai/arcade-urchin.ts` | [signature-slot3-morblass](../../ideas/brainstorm/signature-slot3-morblass.md) | GO (with `RIME_URCHIN_ENABLED`) | [morblass-rime-urchin-balance-measure](../../ideas/done/morblass-rime-urchin-balance-measure.md) | Flip with its trap flag |
| `STONE_SHELL_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-rokcore](../../ideas/brainstorm/signature-slot3-rokcore.md) | GO (64 seeds, max Rokcore +1.7 pp) | [rokcore-stone-shell-2v2-64seed](../../ideas/done/rokcore-stone-shell-2v2-64seed.md) | Flip with `ARCADE_AI_SHELL_ON`, SIM bump, goldens |
| `ARCADE_AI_SHELL_ON` | `src/core/agents/scripted-ai/arcade-shell.ts` | [signature-slot3-rokcore](../../ideas/brainstorm/signature-slot3-rokcore.md) | GO (with `STONE_SHELL_ENABLED`) | [rokcore-stone-shell-balance-measure](../../ideas/done/rokcore-stone-shell-balance-measure.md) | Flip with its trap flag |
| `RESONANCE_CHIME_ENABLED` | `src/core/data/arcade-traps.ts` | [signature-slot3-echo](../../ideas/brainstorm/signature-slot3-echo.md) | NO-GO (Echo is too strong, 1v1 and 2v2) | [echo-resonance-chime-balance-measure](../../ideas/done/echo-resonance-chime-balance-measure.md) | Retune the chime (sim change), re-measure, then flip, SIM bump, goldens |
| `ARCADE_AI_CHIME_ON` | `src/core/agents/scripted-ai/arcade-chime.ts` | [signature-slot3-echo](../../ideas/brainstorm/signature-slot3-echo.md) | NO-GO (with the chime) | [echo-resonance-chime-balance-measure](../../ideas/done/echo-resonance-chime-balance-measure.md) | Wait for the chime retune |
| `ARCADE_AI_CHIME_ESCAPE_ON` | `src/core/agents/scripted-ai/arcade-chime.ts` | [signature-slot3-echo](../../ideas/brainstorm/signature-slot3-echo.md) | NO-GO (escape AI is worth only about 2.5 pp of Echo's gain) | [echo-resonance-chime-balance-measure](../../ideas/done/echo-resonance-chime-balance-measure.md) | Wait for the chime retune |

## Over-time effects, freeze, roll and super jump

| Flag | File | Parent idea | Latest verdict | Done note | Left |
| --- | --- | --- | --- | --- | --- |
| `BLEED_ENABLED` | `src/core/data/arcade.ts` | [hot-dot-abilities](../../ideas/brainstorm/hot-dot-abilities.md) | NO-GO (rokcore +7.3 pp, treenoc under 40 %; the milder 50-tick version is still NO-GO) | [hot-dot-bleed-milder-measure-slice](../../ideas/done/hot-dot-bleed-milder-measure-slice.md) | Another retune of the bleed, re-measure, then flip, SIM bump, goldens |
| `STATIC_ENABLED` | `src/core/data/arcade.ts` | [hot-dot-abilities](../../ideas/brainstorm/hot-dot-abilities.md) | GO on its own after the milder 1 dmg / 60 tick retune (zephra +4.1 pp is the biggest mover) | [hot-dot-static-milder-measure-slice](../../ideas/done/hot-dot-static-milder-measure-slice.md) | Flip, SIM bump, goldens; the cross-effect question (burning, venom) is still open |
| `HOT_ENABLED` | `src/core/data/arcade.ts` | [hot-dot-abilities](../../ideas/brainstorm/hot-dot-abilities.md) | GO for the rider alone (2v2 over two seed sets, max wispera +3.7 pp) | [hot-dot-hot-2v2-seeds-measure-slice](../../ideas/done/hot-dot-hot-2v2-seeds-measure-slice.md) | Flip, SIM bump, goldens |
| `HOT_PARTNER_ENABLED` | `src/core/data/arcade.ts` | [hot-dot-abilities](../../ideas/brainstorm/hot-dot-abilities.md) | GO after the partner heal share was halved to 500 per mille (max 4.6 pp); needs `HOT_ENABLED` | [hot-partner-mending-wispera-retune](../../ideas/done/hot-partner-mending-wispera-retune.md) | Flip after `HOT_ENABLED`, SIM bump, goldens |
| `FREEZE_RIDER_ENABLED` | `src/core/data/arcade.ts` | [archon-freeze-heal-remove](../../ideas/brainstorm/archon-freeze-heal-remove.md) | GO on its own effect (max Nykra +4.8 pp in 2v2, thin margin) | [freeze-rider-golive-measure](../../ideas/done/freeze-rider-golive-measure.md) | Flip, SIM bump, goldens; invisible until the crowd-control ruleset flag is on |
| `ROLL_ENABLED` | `src/core/data/arcade.ts` | [mvc-dash-roll-cancel](../../ideas/brainstorm/mvc-dash-roll-cancel.md) | NO-GO (several heroes past 5 pp, ishimi and quarrak) | [roll-balance-measure](../../ideas/done/roll-balance-measure.md) | Retune cooldown and recovery after refreshing the 2v2 baseline, re-measure, then flip, SIM bump, goldens |
| `ARCADE_AI_ROLL_ON` | `src/core/agents/scripted-ai/arcade-ai-knobs.ts` | [mvc-dash-roll-cancel](../../ideas/brainstorm/mvc-dash-roll-cancel.md) | NO-GO (measured with `ROLL_ENABLED`) | [roll-balance-measure](../../ideas/done/roll-balance-measure.md) | Wait for the roll retune |
| `SUPER_JUMP_ENABLED` | `src/core/data/arcade.ts` | [mvc-dash-roll-cancel](../../ideas/brainstorm/mvc-dash-roll-cancel.md) | NO-GO (6 of 24 heroes past 5 pp after the retune, 10 before) | [super-jump-retune-measure](../../ideas/done/super-jump-retune-measure.md) | More retune (cooldown or per-hero), re-measure, then flip, SIM bump, goldens |
| `ARCADE_AI_SUPER_JUMP_ON` | `src/core/agents/scripted-ai/arcade-ai-knobs.ts` | [mvc-dash-roll-cancel](../../ideas/brainstorm/mvc-dash-roll-cancel.md) | NO-GO at Hard (10 of 24 past 5 pp) | [super-jump-hard-measure](../../ideas/done/super-jump-hard-measure.md) | Wait for the super jump retune |

## Terrain, light and apocalypse

| Flag | File | Parent idea | Latest verdict | Done note | Left |
| --- | --- | --- | --- | --- | --- |
| `TERRAIN_SLOW_ENABLED` | `src/core/sim/arcade-numbers.ts` | [archon-terrain-rules](../../ideas/brainstorm/archon-terrain-rules.md) | NO-GO (2v2 ouroth +9.8 pp; 1v1 treenoc 39.9 %) | [dark-flags-light-terrain-measure](../../ideas/done/dark-flags-light-terrain-measure.md) | Retune `TERRAIN_SLOW_PM`, re-measure, then flip, SIM bump, goldens |
| `TERRAIN_WATER_SLOW_ENABLED` | `src/core/sim/arcade-numbers.ts` | [archon-terrain-rules](../../ideas/brainstorm/archon-terrain-rules.md) | Not measured on its own (the combined slow is NO-GO) | [terrain-slow-patches-dark](../../ideas/done/terrain-slow-patches-dark.md) | Measure the water half alone, then flip, SIM bump, goldens |
| `TERRAIN_AIR_SLOW_ENABLED` | `src/core/sim/arcade-numbers.ts` | [archon-terrain-rules](../../ideas/brainstorm/archon-terrain-rules.md) | Not measured on its own (the combined slow is NO-GO) | [terrain-slow-patches-dark](../../ideas/done/terrain-slow-patches-dark.md) | Measure the air half alone, then flip, SIM bump, goldens |
| `TERRAIN_FIRE_BURN_ENABLED` | `src/core/sim/arcade-numbers.ts` | [archon-terrain-rules](../../ideas/brainstorm/archon-terrain-rules.md) | NO-GO (the note says hold the flag false) | [terrain-fire-burn-measure](../../ideas/done/terrain-fire-burn-measure.md) | Decide on a retune, re-measure, then flip, SIM bump, goldens |
| `LIGHT_CYCLE_ENABLED` | `src/core/sim/systems/arcade/light-cycle.ts` | [archon-light-dark-cycle](../../ideas/done/archon-light-dark-cycle.md) | NO-GO (1v1 pax and treenoc under 40 %; 2v2 seven heroes past 5 pp) | [dark-flags-light-terrain-measure](../../ideas/done/dark-flags-light-terrain-measure.md) | Retune the day and night damage swing, re-measure, then flip, SIM bump, goldens |
| `APOCALYPSE_HOLD_ENABLED` | `src/core/sim/systems/arcade/apocalypse.ts` | [archon-apocalypse](../../ideas/done/archon-apocalypse.md) | Not measured | [apocalypse-super-hold-dark](../../ideas/done/apocalypse-super-hold-dark.md) | Measure, then flip, SIM bump, goldens |

## Stun and Snag streak levers (all parked)

Every lever failed the streak target (about 96 game ticks longest Snag streak), so none went on to the balance gate. Flags stay false by design.

| Flag | File | Parent idea | Latest verdict | Done note | Left |
| --- | --- | --- | --- | --- | --- |
| `SHORT_HIT_STUN_ENABLED` | `src/core/data/arcade-traps.ts` | [stun-retune-snag-streak-levers](../../ideas/done/stun-retune-snag-streak-levers.md) | NO-GO (lever 3, tail did not shorten) | [stun-retune-snag-streak-lever-3-slice](../../ideas/done/stun-retune-snag-streak-lever-3-slice.md) | Nothing planned; keep parked or delete the lever |
| `SHORT_SNAG_ROOT_ENABLED` | `src/core/data/arcade-traps.ts` | [stun-retune-snag-streak-levers](../../ideas/done/stun-retune-snag-streak-levers.md) | NO-GO (lever 4; 2v2 fails four heroes) | [stun-retune-snag-streak-lever-4-slice](../../ideas/done/stun-retune-snag-streak-lever-4-slice.md) | Nothing planned |
| `LONG_RECOVERY_INVULN_ENABLED` | `src/core/data/arcade-traps.ts` | [stun-retune-snag-streak-levers](../../ideas/done/stun-retune-snag-streak-levers.md) | NO-GO (lever 5; Normal got worse) | [stun-retune-snag-streak-levers-3-5-slice](../../ideas/done/stun-retune-snag-streak-levers-3-5-slice.md) | Nothing planned |
| `SNAG_ROOT_BREAKS_ON_HIT_ENABLED` | `src/core/data/arcade-traps.ts` | [stun-retune-snag-streak-levers](../../ideas/done/stun-retune-snag-streak-levers.md) | NO-GO (lever 6; streak 120 vs 119 on main) | [stun-retune-snag-streak-lever-6-slice](../../ideas/done/stun-retune-snag-streak-lever-6-slice.md) | Nothing planned |
| `SHORT_SUPER_STUN_ENABLED` | `src/core/data/arcade-traps.ts` | [stun-retune-snag-streak-levers](../../ideas/done/stun-retune-snag-streak-levers.md) | NO-GO (lever 7; streak got worse) | [stun-retune-snag-streak-lever-7-slice](../../ideas/done/stun-retune-snag-streak-lever-7-slice.md) | Nothing planned |

## Mvc-style and special piece behaviours (built, never measured)

| Flag | File | Parent idea | Latest verdict | Done note | Left |
| --- | --- | --- | --- | --- | --- |
| `ASSIST_ENABLED` | `src/core/data/arcade-assist.ts` | [mvc-assists-and-tag](../../ideas/brainstorm/mvc-assists-and-tag.md) | Not measured | [assist-call-allowed-dark](../../ideas/done/assist-call-allowed-dark.md) | Cooldown state, input bit, the call itself, then flip, SIM bump, goldens |
| `COUNTER_SWAP_ENABLED` | `src/core/data/arcade-counter-swap.ts` | [mvc-variable-counter](../../ideas/brainstorm/mvc-variable-counter.md) | Not measured | [counter-swap-sim-wiring-dark](../../ideas/done/counter-swap-sim-wiring-dark.md) | Measure, then flip, SIM bump, goldens |
| `ARCADE_AI_COUNTER_SWAP_ON` | `src/core/agents/scripted-ai/arcade-ai-knobs.ts` | [mvc-variable-counter](../../ideas/brainstorm/mvc-variable-counter.md) | Not measured | [counter-swap-ai-dark](../../ideas/done/counter-swap-ai-dark.md) | Flip after `COUNTER_SWAP_ENABLED`, measure with it |
| `SNAPBACK_ENABLED` | `src/core/data/arcade-snapback.ts` | [mvc-assists-and-tag](../../ideas/brainstorm/mvc-assists-and-tag.md) | Not measured | [snapback-forced-swap-dark](../../ideas/done/snapback-forced-swap-dark.md) | Decide the triggering button, wire a system, SIM bump, then flip |
| `DELAYED_HYPER_ENABLED` | `src/core/data/arcade-delayed-hyper.ts` | [delayed-hyper design note](delayed-hyper.md) | Not measured | [delayed-hyper-dark-data](../../ideas/done/delayed-hyper-dark-data.md) | Wire into the sim, measure, then flip, SIM bump, goldens |
| `MINIONS_ENABLED` | `src/core/data/arcade-minions.ts` | [archon-adept-minion-foundation](../../ideas/brainstorm/archon-adept-minion-foundation.md) | Not measured | [signature-traps design note](signature-traps.md) | Measure, then flip, SIM bump, goldens |
| `LAVAX_CLASH_IMMUNE_ENABLED` | `src/core/data/arcade.ts` | [lavax-clash-immune-shot](../../ideas/brainstorm/lavax-clash-immune-shot.md) | Not measured | [lavax-clash-immune-shot-dark](../../ideas/done/lavax-clash-immune-shot-dark.md) | Measure, then flip, SIM bump, goldens |
| `PROJECTILE_FALLOFF_ENABLED` | `src/core/sim/arcade-numbers.ts` | [archon-special-piece-behaviours](../../ideas/brainstorm/archon-special-piece-behaviours.md) | Not measured | [projectile-falloff-table-dark](../../ideas/done/projectile-falloff-table-dark.md) | Real table entries, measure, then flip, SIM bump, goldens |
| `STILL_CAST_ENABLED` | `src/core/sim/arcade-numbers.ts` | [archon-special-piece-behaviours](../../ideas/brainstorm/archon-special-piece-behaviours.md) | Not measured | [siren-still-cast-dark](../../ideas/done/siren-still-cast-dark.md) | Real entries, measure, then flip, SIM bump, goldens |
| `CAST_ABORT_ENABLED` | `src/core/sim/systems/arcade/cast-abort.ts` | [archon-special-piece-behaviours](../../ideas/brainstorm/archon-special-piece-behaviours.md) | Not measured | [firebird-cast-abort-dark](../../ideas/done/firebird-cast-abort-dark.md) | Abort of in-flight projectile casts, measure, then flip, SIM bump, goldens |
| `CAST_PHASE_TRACE_ENABLED` | `src/core/sim/arcade-numbers.ts` | [training-frame-data-sim-cast-phase](../../ideas/done/training-frame-data-sim-cast-phase.md) | Not measured (read-out only, no balance effect expected) | [training-frame-data-sim-cast-phase-slice](../../ideas/done/training-frame-data-sim-cast-phase-slice.md) | Wire `castPhase` into the Training readout, then flip when the view needs it |

## Scripted AI tuning knobs

| Flag | File | Parent idea | Latest verdict | Done note | Left |
| --- | --- | --- | --- | --- | --- |
| `ARCADE_AI_HARD_EASE_ON` | `src/core/agents/scripted-ai/arcade-ai-knobs.ts` | [hard-ai-spread](../../ideas/brainstorm/hard-ai-spread.md) | Not measured | [hard-ai-ease-flag-slice](../../ideas/done/hard-ai-ease-flag-slice.md) | Measure Hard spread, then flip, SIM bump, goldens |
| `ARCADE_AI_HARD_NO_SIDESTEP_ON` | `src/core/agents/scripted-ai/arcade-ai-knobs.ts` | [hard-ai-spread](../../ideas/brainstorm/hard-ai-spread.md) | Not measured | [hard-ai-no-sidestep-dark](../../ideas/done/hard-ai-no-sidestep-dark.md) | Measure Hard spread, then flip, SIM bump, goldens |
| `ARCADE_AI_HARD_NO_STILL_DODGE_ON` | `src/core/agents/scripted-ai/arcade-ai-knobs.ts` | [hard-ai-spread](../../ideas/brainstorm/hard-ai-spread.md) | NO-GO (the flag has zero effect: the AI never sees a shot that is not yet in flight) | [hard-ai-dash-avoid-flag](../../ideas/done/hard-ai-dash-avoid-flag.md) | Nothing planned; remove the flag or give the sim a cast wind-up entity |
| `ARCADE_AI_TRANSLUCENT_BLIND_ON` | `src/core/agents/scripted-ai/arcade-ai-knobs.ts` | [wraith-ai-blind-dark](../../ideas/done/wraith-ai-blind-dark.md) | Not measured | [wraith-ai-blind-dark](../../ideas/done/wraith-ai-blind-dark.md) | Measure, then flip, SIM bump, goldens |
