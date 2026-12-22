---
status: done
priority: medium
added: 2026-11-19
---

# SOLID refactor audit: what is done and what remains

Status: Arena.ts is down to 491 lines and Hud.ts to 240 (from 1288 and 1245) via f43cf3ee and earlier splits; Arena stays in size-grandfather.json, so the remaining Arena steps below are still open (checked 2026-11-27).

Source: the planners' audits in `.scratch/plans/solid-arena.md` (`src/game/scenes/Arena.ts`, 1288 lines) and `.scratch/plans/solid-hud.md` (`src/game/scenes/Hud.ts`, 1245 lines). Each step is one work package, ranked and independent.

## Rules for every step

- Pass a context object (scene, view, prefs, callbacks), never `this`.
- Pure moves: no behaviour change, draw order, call order and depth literals stay byte-identical.
- One agent per shared file (Arena.ts, Hud.ts, REPO-MAP, size budgets).
- Ratchet the caps in `tools/ci/size-grandfather.json` down as each file shrinks.
- Arena keeps the scene lifecycle, the `advance()` order and the `update()` order. Hud keeps lifecycle, update orchestration, prefs and the `text()` factory (share it via `hud/hud-text.ts`). Arena calls `Hud.comboBoxes/heroLabels/numberBoxes/popBoxes/textSizes` by name, so keep delegating methods.

## Done so far

- HudChrome (scrim, edge grain)
- tall-fills (`mountTallFills`)
- swap-feedback (refusal/swap notice)
- arena-probe (`installArenaProbe`)

## Remaining Arena steps

1. DONE 2026-12-01 (already extracted as `src/game/scenes/arena-input.ts` `mountArenaInput`; cleanup-order test added; Arena is not in size-grandfather.json, nothing to ratchet) arena-input (M): `buildLocalInput(scene, launch, deps)` for keyboard, second player, action bars, pause dialog, announcer, clicks, cleanups. Risk: cleanup order, pause releaseAll. Specs: tester-mode, arcade-tag, versus-hero-pick, hud-labels-sf.
2. lazy-views (M): `mountLazyViews` (rounds, terrain, poses, ccFeed, cleanseFx, motion sinks). Risk: async import stale-scene guards (`arcadeHud===hud`, `view===view`) and mount order of depth-less layers. Specs: round-result, stage-hazards, own-element-fx, arcade-trap, callout-pop-lanes.
3. DONE 2026-12-01 (`src/game/scenes/arena-tick-pipeline.ts` `TickPipeline.consume(events, LIVE_TICK|REPLAY_TICK)`, order test in `arena-tick-pipeline.test.ts`; end check, online step and lingerSession stay in Arena) arena-sim-feed (L, high risk): `TickPipeline.consume(events, {sound})` holding the fixed fan-out order (fx, cleanse, audio, casts, announce, rounds, terrain, poses, ccFeed, motion). Highest value; order, lingerSession and online (session.update, pacer, playOnce) must stay byte-identical; step/record/tester cheats stay in Arena. Specs: golden/determinism unit, online e2e, round-result*, replay playback, ko-fx-shot.
4. arena-draw (M, highest draw-order risk): `FrameDrawer` (samplePos, drawCharacter, drawProjectile, drawMelee, simPositionOf). Characters before projectiles then melee; teamElement/casterShift written by characters before melee. The probe should call `drawer.frame()`. Specs: pseudo3d-*, hero-scale, sprite-sheets, super-impact-shot.
5. playback-controller (S): attachPlayback/reportPlayback plus speed/slowFrame; do together with arena-sim-feed.

onShutdown shrinks as each owner gets `destroy()`; `create()` shrinks to composition.

## Remaining Hud.ts items (ranked)

1. `hud/combo-placer.ts` (ComboPlacer, about 330 lines, risk medium; draw order meters, combos, numbers; shares numberObstacles with 2). Tests: e2e combo-anchor, callout-pop-lanes, arcade-juice; unit combo-anchor.
2. `hud/damage-numbers.ts`: number loop of drawArcade; needs obstacles from 1 via an interface, do with or after 1.
3. `hud/life-label-fit.ts` (low risk; keep the setSlimLabel-before-drawMeter call order). Tests: life-readout, portrait-play, slim-hud.
4. `hud/status-chip-view.ts` (medium; CHIP_RECTS_KEY registry consumed by buildCeil; depth 102). Tests: status-icons, buffs, arcade-tag.
5. `hud/life-bar-renderer.ts` (low-medium; stroke order inside gfx is draw order). Tests: hud, classic-hud.
6. `hud/portrait-view.ts` (medium; back vs gfx layering, depths 98/99/100). Tests: element-mark, tag-view, portrait-play.
7. `hud/meter-view.ts`: coupled to 3 (meterTight) and 4 (portraitBottom); do after 3.

## Later targets

- `pose-layer.ts` (FX lane)
- `arcade-versus.ts`
- then the `src/core` files: an Opus max-effort planner first (sim and golden risk), Sonnet builds.

Audit 2026-11-28: Arena steps 1, 2, 4, 5 are already done (arena-input.ts, arena-lazy-views.ts, arena-draw.ts, arena-playback.ts exist, Arena.ts 491 lines). Only step 3 (arena-sim-feed, L, high risk, touches src/core event order) remains for Arena and needs an Opus planner; every remaining Hud item edits Hud.ts, so no small step was open for a builder (the Hud list above may also be partly stale: hud-life-row, hud-status-chips, hud-portraits exist, recheck before building).

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress (2026-11-28, ideas hygiene): 65118c684 shipped the audit findings. Remains: Arena arena-sim-feed step (Opus plan, high risk) and Hud items (recheck for staleness).

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice: Arena step 3 (arena-sim-feed) and the ranked Hud.ts items (evidence: `src/game/scenes/arena-tick-pipeline.ts` + test, ideas/done/arena-sim-feed.md; `src/game/hud/hud-*.ts`, `life-label-fit.ts`; Hud.ts 279 lines, checked 2026-12-20).

## Audit 2026-12-01 (solid-audit-remaining, checked on main 1fb53e4b5)

Arena.ts is 490 lines, Hud.ts 259. The Hud list above predates the splits; names differ from the plan.

| Item | Status | Evidence |
| --- | --- | --- |
| Arena 1 arena-input | DONE | `scenes/arena-input.ts` (`mountArenaInput`), `arena-input.test.ts` |
| Arena 2 lazy-views | DONE | `scenes/arena-lazy-views.ts` + test |
| Arena 3 arena-sim-feed | DONE later (see Outcome) | `Arena.advance()` still holds the fan-out (fx, cleanse, audio, casts, announce, rounds, terrain, poses, ccFeed, ccDr, motion, lines 353-363); needs an Opus plan |
| Arena 4 arena-draw | DONE | `scenes/arena-draw.ts` + test |
| Arena 5 playback-controller | DONE | `scenes/arena-playback.ts` + test (`playbackCtl` in Arena) |
| Hud 1 combo-placer | DONE (as `HudCombo`) | `hud/hud-combo.ts` (310 lines), `combo-anchor.ts` |
| Hud 2 damage-numbers | DONE (as `HudNumbers`) | `hud/hud-numbers.ts` (121 lines) |
| Hud 3 life-label-fit | DONE | `hud/life-label-fit.ts`, 9cbdd28d9 |
| Hud 4 status-chip-view | DONE (as `HudStatusChips`) | `hud/hud-status-chips.ts` (171 lines) |
| Hud 5 life-bar-renderer | DONE (as `HudBarPainter`) | `hud/hud-bar-painter.ts` (167 lines), `hud/hud-life-row.ts` |
| Hud 6 portrait-view | DONE (as `HudPortraits`) | `hud/hud-portraits.ts` (205 lines) |
| Hud 7 meter-view | DONE in effect | `HudLifeRow.drawMeter/meterTexts`, `hud/meter-math.ts`; Hud.ts only orchestrates |

Only Arena step 3 is open; it is excluded from builder slices (high risk, src/core event order). Next action: an Opus max-effort planner for `TickPipeline.consume`, then a Sonnet build. No S or M step remains, so no code was moved.

## Outcome

Every Arena and Hud step is done (verified 2026-12-20 on main). Files: `src/game/scenes/arena-input.ts`, `arena-lazy-views.ts`, `arena-tick-pipeline.ts` (+ `arena-tick-pipeline.test.ts`), `arena-draw.ts`, `arena-playback.ts`; `src/game/hud/hud-combo.ts`, `hud-numbers.ts`, `life-label-fit.ts`, `hud-status-chips.ts` (`hud-status-chips.test.ts`), `hud-bar-painter.ts`, `hud-life-row.ts` (`hud-life-row.test.ts`), `hud-portraits.ts`. Hud.ts is 279 lines. Arena step 3 closed via ideas/done/arena-sim-feed.md. Later targets (pose-layer.ts, arcade-versus.ts, then the src/core files via an Opus planner) stay as plain text above, not tracked here.
