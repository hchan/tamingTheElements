---
status: in-progress
added: 2026-11-12
sim: yes (roll-cross and super jump, SIM_VERSION bump; goldens) | size: medium | blocked-by: none (dash cancel shipped in SIM_VERSION 66)
priority: medium
---

# Dash and roll cancels

Source of the idea: Marvel vs Capcom 2. Cancel a dash into an attack or a roll to cross an opponent; a super jump or hop. Design with the Dash rules in FUN-DESIGN 2.7; keep deterministic frame data.

## Progress

2026-11-14 (SIM_VERSION 66): dash into attack cancel from dash tick 10 and the front-loaded dash curve are done (FUN-DESIGN 2.3a, 2.7). Roll to cross an opponent and a super jump are still open.

2026-12-10 (mvc-super-jump-slice): super jump built DARK (SUPER_JUMP_ENABLED false, no SIM_VERSION bump, goldens unchanged). Top-down game, so it is a leap: dash with up+down held, farther reach, longer rest and cooldown, no i-frames (FUN-DESIGN 2.7). Air time is unchanged (DASH_TICKS). Going live needs a balance run and a bump.

2026-12-10 (mvc-super-jump-cue-slice): view/audio cue done (RenderArcade.superJump read-out, dash whoosh at 0.6x pitch, launch ring static under reduced motion; no sim change). Remaining: go-live (balance run, SIM_VERSION bump).
2026-12-10 (mvc-super-jump-ai-slice): the scripted AI can use the leap, DARK behind `ARCADE_AI_SUPER_JUMP_ON` (false) and `SUPER_JUMP_ENABLED`; `superJump` in src/core/agents/scripted-ai/arcade-super-jump.ts. Remaining: go-live (balance run and bump).
2026-12-10 (mvc-super-jump-training-data-slice): Training frame-data readout labels the super jump (superJumpFrameData in src/game/app/training-frame-data.ts), hidden while SUPER_JUMP_ENABLED is false. Remaining: go-live only (balance run, SIM_VERSION bump).

2026-12-10 (super-jump-balance-measure-slice): measured with flags on: NO-GO (1v1 full roster 11 of 24 beyond 5pp, 8 outside 40-60%; 2v2 15 of 24 beyond 5pp). Remaining: retune, re-measure, then go-live. See ideas/done/super-jump-balance-measure-slice.md.

2026-12-10 (coordinator): the roll-to-cross half is built DARK as `ROLL_ENABLED` (false) in src/core/data/arcade.ts and dash.ts; see [mvc-roll-cross-slice](../done/mvc-roll-cross-slice.md), [roll-ai-dark](../done/roll-ai-dark.md) and [roll-training-frame-data-row](../done/roll-training-frame-data-row.md). Balance check was NO-GO. Remaining: re-record the stale 2v2 baseline, retune roll cooldown and recovery, go-live, a roll cue.
2026-12-10 (roll-audio-cue-slice): roll audio cue done (`rolling` parameter on pickCues: dash whoosh at 0.85x pitch, 1.15 gain; wired with ROLL_ENABLED so nothing extra plays while it is false; no sim change). Remaining: retune and go-live.
2026-12-10 (roll-launch-ring-cue): roll launch ring done (`ROLL_COLOR` ring on a roll dash, static under reduced motion, wired with ROLL_ENABLED; no sim change). See [roll-launch-ring-cue](../done/roll-launch-ring-cue.md). Remaining: retune and go-live.

2026-12-10 (roll-balance-measure): measured with roll flags on: NO-GO (1v1 full roster 3 of 24 beyond 5pp, ishimi -13.8pp; 2v2 6 of 24, on a stale baseline). See [roll-balance-measure](../done/roll-balance-measure.md). Remaining: refresh 2v2 baseline, retune, go-live.
2026-12-10 (balance-hard-tournament): super jump can now be measured at Hard: `pnpm balance:compare --ruleset arcade --roster full --ai-level hard` against the new Hard baseline (flags off). See [balance-hard-tournament](../done/balance-hard-tournament.md). Remaining: run it with the flags on, retune, go-live.

2026-12-10 (super-jump-hard-measure): measured at Hard with the flags on versus the flags-off Hard baseline: NO-GO (10 of 24 heroes beyond 5 pp, morblass -18.4, lavax -16.6, quarrak +15.0, umbrel +14.7). See [super-jump-hard-measure](../done/super-jump-hard-measure.md). Remaining: retune, re-measure, go-live.

2026-12-11 (roll-retune-measure, DARK, estimates): roll flags on, 1v1 full roster vs arcade-full-baseline: cd/recovery 240/36 = 2 of 24 beyond 5pp (pax -6.3, sindarosa -6.1; ishimi -1.6), 400/40 = 2 of 24 (pax -9.8, lavax +5.4); shipped 120/22 was 3 of 24. Still NO-GO; constants set to 240/36, flags stay off.

2026-12-11 (super-jump-retune-measure, DARK, estimates): Hard, flags on, vs arcade-hard-baseline: shipped 1800/24/100 = 10 of 24 beyond 5pp, A 1500/36/200 = 8, B 1400/36/300 = 6, D 1400/30/200 = 6, C 1500/24/300 = 6 (best: lavax -9.8, morblass -9.2, abyssor/quarrak/umbrel +7.1; sum abs delta 82.6 vs 137.0); Normal with C = 0 of 24 (AI jump is Hard only). Still NO-GO; constants set to 1500/24/300, flags stay off. See [super-jump-retune-measure](../done/super-jump-retune-measure.md). Owner decisions needed: (1) go-live of roll and super jump and the SIM_VERSION bump, one bump or two; (2) whether Hard deltas rather than the 40-60% band are the go-live bar; (3) accept estimate constants if no set reaches GO; (4) the roll 2v2 baseline is stale and needs an owner-approved re-record.

2026-12-17 (roll-golive-attempt, DARK, estimates, SIM_VERSION 166): the arcade-full and arcade-2v2 baselines are current (re-recorded at SIM 166 by hot-dot-f1-go-live), so the "stale 2v2 baseline" item is closed and no re-record is needed. Roll flags on (ROLL_ENABLED and ARCADE_AI_ROLL_ON locally true, reverted), 1v1 full roster vs arcade-full-baseline: cd/recovery 240/36 = 3 of 24 beyond 5pp (brazgor +6.2, lavax +5.4, durrok -5.4; stalemates 1 -> 0), so NO-GO. Sets 180/28 and 320/40 and the 2v2 arm were NOT measured: `cpu-slot` timed out after 1800 s (exit 75) under Mac load and was not bypassed. Flags stay off, no goldens, no bump. Remaining: measure 180/28, 320/40 (and 2v2 for any set with 0 beyond 5pp) when a cpu slot is free; with 16 seeds the 5pp bar is near the noise floor (a different set moves which heroes fail), so consider an owner decision to accept <= 3 of 24 beyond 5pp with none outside 40-60%. Super jump not attempted.
