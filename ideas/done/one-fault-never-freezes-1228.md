---
status: done
added: 2026-12-28
priority: high
size: M
sim: no
class: bug
---

# A broken view, sound or menu page no longer ends the fight or strands the player

Stability hunt: throw once or every frame from a view, effect, HUD piece, sound, spoken line, music change, gamepad read,
camera step or listener, from the sim step, and from a menu screen. The fight goes on or the player gets a clear way back.

## Outcome

Fixed, each with a test that fails on the old code:

- A throw in anything the fight can do without ended the fight, and in Online made this side leave the other. It now logs
  once per part, tells the player once, and the fight goes on. Frame listeners on the fight and HUD scenes are covered too.
  `src/game/scenes/arena-faults.dom.test.ts`
- A throw on the way to the results (run from a timer) left the match card up. The next frame now hands it to the game's
  own "The game stopped" screen. Same test file.
- One teardown that threw skipped the rest. Same test file.
- A gamepad read that threw ended the fight or the board game. Same test file and `src/game/scenes/board-scene-pad.dom.test.ts`
- A broken Online connection line or lobby listener ended the game or cost match frames.
  `src/game/scenes/arena-online-step.test.ts` and `src/game/net/ws/bad-messages.test.ts`
- A menu page that threw while built, shown or closed left a blank or stuck page. `src/ui/router-fault.dom.test.ts`

Sim step errors are not caught and still end the fight.

- A throw in one piece of the bars and numbers over the fight ended it. Each piece is now guarded. Same test file.

The computer giving up opens the results from a frame listener: a throw there still reaches "The game stopped"
(`src/game/app/ai-concede.test.ts`). Browser tests that only collected page errors now also collect logged ones.

Unproven: no browser run and no screenshot of the notice or of the failed page.

## Files

- `src/game/scenes/arena-faults.ts`
- `src/ui/screens/results.ts`
- `src/ui/screens/results.test.ts`
- `src/game/scenes/arena-faults.dom.test.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/arena-tick-pipeline.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/scenes/arena-online-step.ts`
- `src/game/scenes/arena-online-step.test.ts`
- `src/game/scenes/arena-decided.dom.test.ts`
- `src/game/scenes/round-end.dom.test.ts`
- `src/game/scenes/round-end-testkit.ts`
- `src/game/scenes/Board.ts`
- `src/game/scenes/board-scene-pad.dom.test.ts`
- `src/game/input/gamepad.ts`
- `src/game/net/ws/online-client.ts`
- `src/game/net/ws/bad-messages.test.ts`
- `src/ui/router.ts`
- `src/ui/router-fault.dom.test.ts`
- `src/game/app/ai-concede.test.ts`
- `src/game/app/ai-concede.ts`
- `src/game/scenes/Hud.ts`
- `tests/e2e/assist-hud-shot.spec.ts`
- `tests/e2e/board-contest-card.spec.ts`
- `tests/e2e/board-move-to-fight.spec.ts`
- `tests/e2e/board-toggle.spec.ts`
- `tests/e2e/cc-dr-chip-shot.spec.ts`
- `tests/e2e/headless-fixed-tick-shots.spec.ts`
- `tests/e2e/hit-debris-shot.spec.ts`
- `tests/e2e/hit-feel-capture.spec.ts`
- `tools/qa/playthrough.ts`
- `ideas/done/keyboard-focus-never-lost-1228.md`
- `src/game/app/training.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/training-start-fail.dom.test.ts`
- `src/game/app/replay-viewer-start-fail.dom.test.ts`
- `ideas/done/failures-outside-fights-1228.md`
- `ideas/done/versus-options-and-weather-true-1228.md`
- `src/game/hud/ambient-badge-effect.test.ts`
- `src/game/hud/ambient-badge.test.ts`
- `src/game/hud/ambient-badge.ts`
- `src/ui/screens/guide-data.test.ts`
- `src/ui/screens/guide-data.ts`
- `src/ui/screens/guide-weather-when.test.ts`
- `src/game/app/online-chat-view.ts`
- `src/game/app/online-chat.ts`
- `src/game/app/online-lobby-link.ts`
- `src/game/app/online-quick-live.ts`
- `src/game/app/online-quick-view.ts`
- `src/game/app/online-quick.ts`
- `src/ui/screens/character-details.ts`
- `src/ui/screens/garrison.ts`
- `src/ui/screens/objectives.ts`
- `src/ui/screens/objectives-focus.dom.test.ts`
- `src/game/app/tour-keys.ts`
- `src/game/app/tour.ts`
- `src/game/app/tour-keyboard.dom.test.ts`
- `ideas/done/keyboard-focus-everywhere-1228.md`
- `src/game/app/online-arena.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-flow.test.ts`
- `src/game/app/online-start-fail.dom.test.ts`
- `src/game/scenes/arena-teardown.ts`
- `src/game/scenes/arena-teardown.dom.test.ts`
- `ideas/done/leaving-a-fight-cleans-up-1228.md`
- `src/game/boot/game-guard.ts`
- `src/game/app/online-game-stopped.dom.test.ts`
- `src/game/app/online-leave-packet.test.ts`
- `ideas/done/online-game-closed-by-guard-tells-opponent-1228.md`
- `src/game/fx/weather-view.ts`
- `src/game/fx/weather-fx.ts`
- `src/game/fx/ambient-weather.ts`
- `src/game/fx/ambient-overlays.ts`
- `src/game/fx/ambient-weather-view.ts`
- `src/game/fx/weather-through-a-match.test.ts`
- `src/game/fx/weather-view.test.ts`
- `src/game/fx/ambient-overlays.test.ts`
- `src/game/fx/ambient-weather-view.test.ts`
- `src/game/fx/ambient-weather-view-state.test.ts`
- `src/game/fx/ambient-weather-wiring.test.ts`
- `ideas/done/weather-through-a-match-1228.md`
- `src/ui/screens/roster-view.ts`
- `src/ui/screens/roster-render.ts`
- `src/ui/screens/pick-model.ts`
- `src/ui/screens/roster-side-words.dom.test.ts`
- `src/ui/screens/roster-view-pick.dom.test.ts`
- `ideas/done/built-sentences-read-right-1228.md`

