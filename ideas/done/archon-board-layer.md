---
status: done
added: 2026-11-12
sim: no (new layer above the fight sim, design first) | size: big | blocked-by: none (design approved by the owner, docs/design/archon-board.md)
priority: medium
---

# A strategic board between fights

Source of the idea: Archon II. Concentric element bands (Fire, Air, Water, Earth) plus Void. Moving a piece onto an enemy starts a fight in an arena of that terrain. Could be a new mode behind the same Play menu entry (no mode words). Large; design first.

## Progress

2026-11-30: design doc written, [docs/design/archon-board.md](../../docs/design/archon-board.md) (bands, Nexus, move-to-fight, band to stage mapping, World Tour and Versus placement, keyboard and pad input, sim/view split, power points, slices A to I). Idea stays in brainstorm: next is slice A (pure board model).

2026-12-10: slice A built, [archon-board-model-slice-a](../done/archon-board-model-slice-a.md) (`src/core/board/board.ts`, pure model, not exported yet). Next: slice B (tools runner on the model) and slice C (app state, index export).

2026-12-10: slice B built, [archon-board-runner-slice-b](../done/archon-board-runner-slice-b.md): `tools/sim/board-paper.ts` now runs on `src/core/board/board.ts` at the 40-round cap. 2000 games, seeds 1 to 2000: first mover 50.7%, second 49.1%, tie 0.1%; ends wipe 38.3% / Nexus 42.5% / cap 19.3%; rounds mean 21.1, median 23, p90 40; 9.0 fights/game; fire 52.8%, earth 53.3%, water 48.5%, air 45.6%. Paper prototype (60-round cap) was 52.5% first mover, 38.4% / 42.9% / 18.7%: within noise, no mismatch (cap rate stays about 19% at 40 rounds).

2026-12-10: slice C built, [archon-board-slice-c](../done/archon-board-slice-c.md): `src/core/index.ts` exports the board model; `src/game/app/board-run.ts` holds the run, save key `tte.board.v1`, resume and the fight hand-over (`fightFor`, `playMove`). Dark: no screen, no menu entry. Next: slice D (board screen).

2026-12-10: slice D pure part built, [board-cursor-model](../done/board-cursor-model.md): `src/game/app/board-cursor.ts` (immutable cursor, 8-way clamped move, select, confirm, cancel, key and pad dir mapping). Next: the Phaser board screen on top of it.
2026-12-10: slice D announcer lines built, [board-announcer-lines](../done/board-announcer-lines.md): pure `src/game/app/board-lines.ts`. Still open in D: grid, bands, cursor, keyboard and pad, wiring to the announcer.

2026-12-10: slice D layout model built, [board-screen-layout-model](../done/board-screen-layout-model.md): pure `src/game/app/board-layout.ts` (`layoutBoard`, `cellRect`, `bandLabel`: cells and band rings to whole-pixel rectangles, word labels, cursor and target marks from `board-cursor.ts`). Still open in D: the Phaser scene that draws it, keyboard and pad wiring, announcer wiring.

2026-12-10: slice D key and pad mapping built, [board-key-actions](../done/board-key-actions.md): pure `src/game/app/board-keys.ts` (`actionFromKey`, `actionFromPad`, `DirRepeat` 250 ms stepper). Still open in D: the Phaser scene, wiring these to the controller and announcer.
2026-12-10: [board-paper-board-ai](../done/board-paper-board-ai.md): `tools/sim/board-paper.ts --ai greedy|easy|normal|hard` (default greedy, output unchanged). `--ai normal`, 2000 games, seeds 1 to 2000, fights still the weighted coin flip: first mover 49.0%, second 51.0%, tie 0.0%; ends wipe 0.0% / Nexus 100.0% / cap 0.0%; rounds mean 4.6, median 4, p90 7; 0.1 fights/game (the AI avoids losing contests and rushes the Nexus, so the paper board ends in about 5 rounds; fire 62.9%, water 69.7%, air 31.7%, earth 52.4% on very few fights).
2026-12-10: slice D fight result built, [board-fight-result](../done/board-fight-result.md): `src/game/app/board-fight.ts` (`finishFight`: `playMove`, save, return the `win`/`step`/`contest` announcer event). Still open in D: the Phaser scene, keyboard and pad wiring, announcer wiring.
2026-12-10: slice D controller hold line, [board-controller-nexus-hold-line](../done/board-controller-nexus-hold-line.md): `boardInput` now sends the `nexus-hold` line after a step. Follow-up: a tie at the round cap (winner -1) has no announcer line.

2026-12-10: slice D power point marks built, [board-draw-power-point-marks](../done/board-draw-power-point-marks.md): optional `points` in `DrawState` give `point` draw items between cells and pieces. Still open in D: the Phaser scene, wiring.
2026-12-10: slice D scene model built, [board-frame-model](../done/board-frame-model.md): `src/game/app/board-frame.ts` (`frameStep`: held keys via `DirRepeat`, pressed keys via `actionFromKey`, controller, then draw list). Still open in D: the Phaser scene, pad wiring, `reach`/`concede` actions.
2026-12-10: slice D round-cap tie line, [board-round-cap-tie-line](../done/board-round-cap-tie-line.md): `BoardLineEvent` gains `{ kind: 'tie' }` ("Draw at the round limit, equal health.") and `finishFight` returns it at `endedBy === 'cap'` with `winner === -1`. Follow-up: board-controller `endLine` still returns undefined for that case; wire it to the tie event.
2026-12-10: slice D controller tie and power point lines, [board-controller-tie-and-point-lines](../done/board-controller-tie-and-point-lines.md): `boardInput` returns the tie line at the cap and takes optional local `points` to announce a power point step (step, power-point, nexus-hold, end). Still open in D: the Phaser scene, wiring.
2026-12-10: slice D reach preview model, [board-reach-preview](../done/board-reach-preview.md): `src/game/app/board-reach.ts` (`reachSquares`, either side). Still open: R / Y key wiring, overlay, reach announcer line.
2026-12-10: slice D reach key, [board-frame-reach-key](../done/board-frame-reach-key.md): `KeyR` toggles `model.showReach`; `frameStep` adds `reach` draw items (contest colour for contests) between cells and points from `reachSquares`. Still open in D: the Phaser scene, pad wiring, `concede`, announcer reach line.
2026-12-10: slice D reach announcer line, [board-reach-line](../done/board-reach-line.md): `BoardLineEvent` gains `reach` and `frameStep` announces it when R turns the preview on over a piece. Still open in D: the Phaser scene, pad wiring, `concede`.
2026-12-10: slice D pad wiring, [board-frame-pad](../done/board-frame-pad.md): `frameStep` takes optional `pad` (pressed buttons via `actionFromPad`, axes past the 0.5 dead zone as a held direction through the same DirRepeat, keys win). Still open in D: the Phaser scene, `concede`.
2026-12-10: slice D concede, [board-frame-concede](../done/board-frame-concede.md): Backspace or pad 8 ends the run for the side to move (new `concede` controller action and line; recorded as endedBy 'wipe', no core change). Still open in D: the Phaser scene, the gamepad-polling caller.
2026-12-10: slice D scene emits, [board-scene-line-and-fight](../done/board-scene-line-and-fight.md): `Board.update` emits `board-line` and `board-fight` from the `frameStep` result. Still open in D: a listener for the announcer and fight (run `finishFight`), registering the scene.
2026-12-10: slice D scene announcer, [board-scene-announcer](../done/board-scene-announcer.md): `Board` listens for `board-line`, speaks it through an `Announcer` and shows a Text caption; shutdown cleans up. Still open in D: the `board-fight` listener (run `finishFight`), registering the scene.
2026-12-10: slice D scene resolve, [board-scene-resolve-fight](../done/board-scene-resolve-fight.md): `Board.resolveFight(attackerWins)` finishes the pending contest (`finishFight`), emits `board-line`. Still open in D: the caller that runs the Arena fight.

2026-12-10: slice D fight caller, [board-scene-fight-caller](../done/board-scene-fight-caller.md): `src/game/scenes/board-fight-runner.ts` runs the headless fight and `Board` calls `resolveFight` with the result. Still open in D: registering the scene, the menu entry.
2026-12-11: slice D Phaser scene confirmed complete on main (Board.ts, registered, `?ff=boardDemo`, announcer, fight caller, pad polling, dom tests, board-demo-shot spec green on PC). Nothing left to build in D except the owner-gated menu entry: [board-scene-slice-d-verified](../done/board-scene-slice-d-verified.md). Parent stays open.
2026-12-11: slice E pure part, [archon-board-result-card-slice-e](../done/archon-board-result-card-slice-e.md): `src/game/app/board-result-card.ts` (winner, loser, stage, hp left, announcer line from board-lines). Slice E is pure-only: scene wiring and the e2e move-to-fight round trip stay open.

2026-12-11: slice E scene wiring: after `resolveFight` the Board scene shows the result card (`boardCardLayout`, panel + Text over the grid; a key or 5 s returns to the grid), runner now reports health left; dom test for resolve -> card -> grid. Open: the e2e move-to-fight round trip: a Playwright key replay (PC, tried 14 runs) did not reach the contest, the cursor oscillated Earth to Nexus and ignored the planned keys, cause not found. Idea stays in brainstorm: menu entry is owner-gated.

2026-12-12: slice F pure part: `src/game/app/board-menu-option.ts` (`boardMenuOption`: "Board" toggle with plain-words sub per screen, null unless the new off-by-default `boardMenu` flag, `?ff=boardMenu`, dev and test builds, in `src/game/platform/flags.ts`); tests `board-menu-option.test.ts` (banned words) and `flags.test.ts`. Status of C to F: C done (`src/game/app/board-run.ts`, `board-fight.ts`, board-run.test.ts, [archon-board-slice-c](../done/archon-board-slice-c.md)); D done (`src/game/scenes/Board.ts` plus `src/game/app/board-*.ts`); E pure plus scene wiring done (`board-result-card.ts`, Board.ts), e2e move-to-fight round trip still open; F: flag and option model only. F next steps: (1) render the toggle in `src/ui/screens/arcade-versus.ts` team-select (364 lines, call `boardMenuOption(flags,'versus')`, carry a `board` value in `PickValues`) with a DOM test; (2) same for the World Tour screen; (3) route a started board run to `newBoardRun` in `src/game/app/main.ts` (`enterPlay`); (4) a repo test that the shipped menu copy has no banned words. Menu placement stays owner-gated.

2026-12-11: test hook `__TTE__.board.contest(attackerWins, atkHp, defHp)` (test builds, `?ff=boardDemo`) resolves a contest so the result card shows; spec `tests/e2e/board-contest-card.spec.ts` saves `.scratch/board-demo/board-result-card.png` (archon-board-contest-test-hook).

2026-12-12: closed. Slices A to F are built (see the log above, [board-menu-toggle-ui](board-menu-toggle-ui.md), [board-run-routing](board-run-routing.md)) and the e2e move-to-fight round trip is green on the PC (board-move-to-fight-e2e). The only remainder is the owner-gated menu placement: [../brainstorm/board-menu-placement-owner.md](../brainstorm/board-menu-placement-owner.md). Note: the split-flash screenshot of the contest cannot be taken headless, because the fight resolves within the 400 ms flash; the result card screenshot (`board-contest-card.spec.ts`) covers the visible outcome.
