---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# A watched replay names the players in its verdicts, and a left click turns a story page.

A replay says "YOU WIN" or "YOU LOSE" from Player 1's side, though the watcher fought on neither side. A story page
says any key continues, yet a mouse click on it does nothing.

## Files

- `src/game/platform/local-side.ts`
- `src/game/hud/round-view.ts`
- `src/game/hud/round-announcer.ts`
- `src/game/hud/round-result-view.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/Cinematic.ts`
- `src/game/scenes/replay-as-played.dom.test.ts`
- `src/game/hud/round-view.test.ts`
- `src/game/scenes/cinematic-pad.dom.test.ts`

## Outcome

- A watched replay says "PLAYER n WINS" on the round banner and the result card, with both players' numbers. The
  round lines it composes name the player too. Live fights keep their words. Tests:
  `src/game/scenes/replay-as-played.dom.test.ts`, `src/game/hud/round-view.test.ts`.
- A left click on a story page does what any key does; right and middle clicks do nothing; a click on Skip only skips.
  Test: `src/game/scenes/cinematic-pad.dom.test.ts`.
- No browser run and no screenshot were taken.
