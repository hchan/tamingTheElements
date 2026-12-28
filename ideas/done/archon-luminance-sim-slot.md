---
status: done
added: 2026-11-28
sim: yes | size: medium | blocked-by: none
priority: medium
---

# In fights the hour of day now changes damage: the favoured element hits 10% harder and the opposed one 5% softer

## Files

- `docs/ARCHITECTURE.md`
- `docs/BALANCE.md`
- `docs/DETERMINISM.md`
- `docs/FUN-DESIGN.md`
- `docs/REPO-MAP.md`
- `docs/design/dark-flags.md`
- `docs/qa/light-cycle-night-chip-1227.png`
- `ideas/done/archon-light-dark-cycle.md`
- `ideas/done/archon-luminance-sim-slot.md`
- `ideas/done/archon-luminance-dark-phase-1223.md`
- `ideas/done/light-cycle-damage-dark.md`
- `ideas/epics/archon-board-game.md`
- `src/core/agents/scripted-ai/arcade-moth.test.ts`
- `src/core/agents/scripted-ai/arcade-tags.test.ts`
- `src/core/agents/scripted-ai/arcade-wall.test.ts`
- `src/core/data/arcade-luminance.ts`
- `src/core/sim/events.ts`
- `src/core/sim/systems/arcade/cc-iced.test.ts`
- `src/core/sim/systems/arcade/cc.test.ts`
- `src/core/sim/systems/arcade/charge.test.ts`
- `src/core/sim/systems/arcade/combo.test.ts`
- `src/core/sim/systems/arcade/hit.test.ts`
- `src/core/sim/systems/arcade/hit.ts`
- `src/core/sim/systems/arcade/light-cycle.test.ts`
- `src/core/sim/systems/arcade/light-cycle.ts`
- `src/core/sim/systems/arcade/luminance-step.test.ts`
- `src/core/sim/systems/arcade/luminance-terrain-cap.test.ts`
- `src/core/sim/systems/arcade/luminance.ts`
- `src/core/sim/systems/arcade/meter.test.ts`
- `src/core/sim/systems/arcade/run-boost.test.ts`
- `src/core/sim/systems/arcade/super-timing.test.ts`
- `src/core/sim/systems/arcade/super.test.ts`
- `src/core/sim/systems/arcade/supers.test.ts`
- `src/core/sim/systems/arcade/trap-chime.test.ts`
- `src/core/sim/systems/arcade/weather-rules.test.ts`
- `src/core/version.ts`
- `src/game/a11y/announcer-words.test.ts`
- `src/game/a11y/announcer.ts`
- `src/game/app/tour-hour-card.dom.test.ts`
- `src/game/app/tour-hour.test.ts`
- `src/game/app/training-truth.dom.test.ts`
- `src/game/audio/arcade-cues.test.ts`
- `src/game/audio/arcade-cues.ts`
- `src/game/audio/moved-stingers.test.ts`
- `src/game/fx/ambient-weather-view-state.test.ts`
- `src/game/fx/sky-badge-place.test.ts`
- `src/game/hud/luminance-chip-view.test.ts`
- `src/game/hud/luminance-chip-view.ts`
- `src/game/hud/luminance-chip.test.ts`
- `src/game/hud/luminance-chip.ts`
- `src/game/scenes/arena-lazy-views.ts`
- `src/ui/screens/guide-data.ts`
- `src/ui/screens/help-arena-hazards.dom.test.ts`
- `src/ui/screens/hero-facts.dom.test.ts`
- `src/ui/screens/hero-facts.ts`
- `tests/e2e/light-cycle.spec.ts`
- `tests/fixtures/balance/arcade-2v2-baseline.json`
- `tests/fixtures/balance/arcade-baseline.json`
- `tests/fixtures/replays/arcade-1v1.replay.json`
- `tests/fixtures/replays/arcade-assist.replay.json`
- `tests/fixtures/replays/arcade-cc.replay.json`
- `tests/fixtures/replays/arcade-elemental.replay.json`
- `tests/fixtures/replays/arcade-magic.replay.json`
- `tests/fixtures/replays/arcade-moves.replay.json`
- `tests/fixtures/replays/arcade-ot.replay.json`
- `tests/fixtures/replays/arcade-roster24-b1.replay.json`
- `tests/fixtures/replays/arcade-roster24-b2.replay.json`
- `tests/fixtures/replays/arcade-roster24-b3.replay.json`
- `tests/fixtures/replays/arcade-run.replay.json`
- `tests/fixtures/replays/arcade-tag.replay.json`
- `tests/fixtures/replays/arcade-tag3.replay.json`
- `tests/fixtures/replays/arcade-traps.replay.json`
- `tests/fixtures/replays/arcade-weather.replay.json`
- `tests/fixtures/replays/random-2v2-ch3.replay.json`
- `tests/fixtures/replays/random-vs-random.replay.json`
- `tests/repo/dark-flags-ledger.test.ts`
- `tests/repo/fun-metrics.test.ts`
- `tests/repo/help-arena-hazards.test.ts`
- `tests/repo/luminance-dark.test.ts`
- `tests/repo/run-match-sim.test.ts`
- `tests/repo/tools-sim-ability-usage-audit-1218x.test.ts`
- `tests/repo/tools-sim-fun-report-audit-1218x.test.ts`
- `tests/repo/tools-sim-timing-probe-audit-1218x.test.ts`
- `docs/design/archon-magic.md`
- `tests/repo/presentation-coverage.test.ts`

## Outcome

Live at SIM_VERSION 186 (`LUMINANCE_SIM_ON` true). Eight phases of 750 game ticks, start phase from the match seed, favoured element 1100 pm and opposed element 950 pm, no state slot. The fight shows a chip with the hour and the favoured element, a quiet chime and a screen-reader line mark a change, and the Guide and hero panels give the numbers. The older unused +10% swing is removed.

Balance GO measurement (64 seeds per arm, before the SIM 185 base): largest 2v2 moves quarrak -2.4 and cyclonius +2.3 points; largest 1v1 move abyssor -1.6; timeouts 0 and stalemates 6 on both sides.

Re-recorded baselines against SIM 185: 1v1 (64 seeds) 42.4 to 58.8 %, largest move glimmaw +1.9 points; 2v2 (8 seeds) 39.1 to 60.9 %, largest moves kindrel +9.8, nykra -6.6, vortigal -5.5 points (184 matches per hero, noisy).

Picture (PC, 1280x720): docs/qa/light-cycle-night-chip-1227.png. 1v1 by day, 1v1 by night and 2v2 were looked at.

Unproven: the chime by ear, phones, the Hard and full-roster baselines (not re-measured), and the chip over the combo counter on screen (unit test only).

## History

Split from archon-bits. Only if the view-only version reads well: a deterministic tick-driven cycle (integer phase, no trig,
LUT), a small per-element damage pm (cap shared with 2.14/2.15 `capDamage`), an event for the phase change, SIM_VERSION bump,
golden and balance re-record with a stated reason.

No state slot (decided 2026-12-24; replaces the ArcadeW slot in the older notes below): the phase is a pure function of the
game tick and the match seed (start phase from the `luminance.start` stream, a change every 750 game ticks).

- 2026-12-17: blocked-by cleared (owner removed the NOT PUSHED sim hold, 29aef5aaf); stale-night-hold-blockers-1217.
- 2026-12-23: dark phase wiring done (`systems/arcade/luminance.ts`, `LUMINANCE_SIM_ON` false, call in `arcadeHitAmount`; archon-luminance-dark-phase-1223). Next: phase-change event, ArcadeW slot, SIM bump, goldens.
- 2026-12-18: data slice done (`src/core/data/arcade-luminance.ts`, phase and pm LUT, not read by the sim); archon-luminance-lut.

- Progress 2026-12-23 (audit, brainstorm-stale-progress-1223): the "Next: phase-change event" above is stale. Phase-change event shipped dark in e67cc1baf (`luminancePhaseChangedAt`, `emitLuminancePhase`, event kind 93, behind `LUMINANCE_SIM_ON`; luminance-phase-event-dark-1223). The arena chip view-model and HUD wiring are also on main, dark (5bccfb609, d848a7535). Real next slice: the ArcadeW slot (phase stored in sim state), then the SIM_VERSION bump, goldens and the balance measurement with `LUMINANCE_SIM_ON` flipped (sim yes).

- Progress 2026-12-23 (luminance-step-dark-1223, slice 1 done, dark): `stepLuminance(world, sink, enabled = LUMINANCE_SIM_ON)` in `systems/arcade/luminance.ts`, called from `arcadeTrapSystem` right after `stepAmbientWeather`. It derives the phase change from the game tick (no state slot), emits event 93 on the first game tick of each phase (8 per 6000 game ticks), runs only in Arcade and never while the clock is held (the traps slot does not run then); flag off does nothing. Test: `luminance-step.test.ts`.
  Remaining plan: slice 2 = balance measure (local flag flip, `balance:compare --ruleset arcade --seeds 64` and `--team-size 2 --seeds 64`, same seeds in both arms; GO = no hero moves more than 5 pp, stalemates and timeouts unchanged). Slice 3 = `LUMINANCE_SLOT = HAZARD_BASE + HAZARD_STRIDE` in state.ts (ARCADE_W +1), edge-detect from the slot, flag on, SIM_VERSION bump, golden and balance re-record, chip HUD reads `ar.luminance`.
  Coordinator decisions: the cycle runs across the whole match (no per-round reset); bump order is Ember retune, then Rokcore, then luminance; values 1100/950 pm stay; the audio cue is a later slice.

- Progress 2026-12-27 (luminance-seeded-exact-1227, dark): start phase from the match seed (`luminanceStartPhase`), exact damage (8 becomes 8.8 or 7.6, no floor), phase index without a floor. This replaces "Slice 3 = `LUMINANCE_SLOT`" above: no slot, no `ARCADE_W` change. Next: chip and sky show the seeded phase, World Tour hour matches the fight, balance measure, then flag on with a SIM_VERSION bump and re-record.

- Progress 2026-12-27 (S4 and S5 done, dark): the arena chip and sky tint read the sim's `luminancePhaseIndexAt` (match seed, game tick); with the flag on the DAY / NIGHT badge and its spoken lines go away. The World Tour card derives its hour from the fight's match seed (the Void card too, so no eclipse hour and the eight stages no longer run dawn to small hours in order). Next: S6 PC measure, S7 go-live. For S7: the flag-off default assertions in the chip, sky and Tour tests need flipping, and the chip has no screen-reader line for a phase change.

- Progress 2026-12-27 (sky look, dark): 1280x720 shots of all eight phases on air, fire and water showed fighters, projectiles, hazard warnings and the chip fine, but dawn, morning, noon and afternoon looked the same. Each phase now has its own hue (`PHASE_TINTS`, `light-cycle.ts`; midnight unchanged; test in `light-cycle.test.ts`); retaken shots pass. Not looked at: the 3 s crossfade, reduced motion, high contrast, earth and Void stages, team fights.

- Progress 2026-12-27 (S7 go-live branch prepared, NOT merged): Mote Swarm goes live first, then the S6 balance measurement decides GO or NO-GO. The branch holds, as separate commits: the terrain-cap record (`luminance-terrain-cap.test.ts`: on the fire patch a fire hero's +10% is lost against air and cut to 4% against neutral in Sun), the switched-on expectations, the player side (Help line, quiet chime on a phase change, screen-reader line, hero panel plain numbers), exact-number tests that pin the hour off, and last the flag flip with docs. After a GO: merge, bump SIM_VERSION with a reason, re-record goldens, replay fixtures and both Arcade balance baselines, re-pin the hashes the run names, run `tests/e2e/light-cycle.spec.ts` (not run yet) and take real-game screenshots. On NO-GO merge nothing from the branch except, if wanted, the two test-only commits that pass with the flag off.
- Progress 2026-12-27 (go-live branch seen in the real game, PC, still unmerged): `light-cycle.spec.ts` passed on the branch; screenshots of the chip (1v1, 2v2), World Tour card, Guide weather line, Help height and hero panels, and the spoken phase lines, were checked. One fault fixed: the chip now waits out the round intro, whose name cards reached into it. Not checked: the chime by ear, phones, high contrast.
- Progress 2026-12-27 (sky look 2, dark): looked at the 3 s crossfade, earth and Void stages in all eight phases, reduced motion, high contrast (earth, Void, fire) and a 2v2 team fight. Fighters, health bars, hazard warnings and the chip read fine; no hard jump or banding in the crossfade (tick-by-tick test in `light-cycle.test.ts`); weather plus phase tint is not muddy; reduced motion switches at once, as designed. One fix: morning and noon looked alike on the earth floor, so noon is now a cool white (real pictures, CIELAB: earth 4.6 to 5.9, water 5.1 to 6.6). Still subtle: morning against noon on the air floor (about 4.4, unchanged). Not looked at: high contrast on the water and air floors.
- Progress 2026-12-27 (third picture pass, PC, still unmerged): main and the noon tint are merged in. Looked at high contrast on the water and air floors and one Void shot, reduced motion before and after a phase change, a 2v2 with the called partner drawn, the Final Round and Sudden Death intros (chip hides behind the name cards and comes back at FIGHT) and a super banner (chip hides under the band). One fault fixed: the chip was drawn over the combo counter, so it now publishes its box for the counter to steer clear of (unit test; not yet seen on screen). Not checked: the chime by ear, a partner call banner overlapping the chip.
