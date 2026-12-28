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

Not changed (files held by others): a throw inside the HUD scene's own `Hud.update` still ends the game with "The game
stopped" and its way back to the menu. Exact fix: run each widget update in `Hud.ts` through a `PartFaults.run`.

Unproven: no browser run and no screenshot of the notice or of the failed page.

## Files

- `src/game/scenes/arena-faults.ts`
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
