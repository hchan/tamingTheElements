---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# A watched replay should name the players in its verdicts, and a left click should turn a story page.

A replay says "YOU WIN" or "YOU LOSE" from Player 1's side, though the watcher fought on neither side. A story page
says any key continues, yet a mouse click on it does nothing.

## Files

- `src/game/platform/local-side.ts`
- `src/game/hud/round-view.ts`
- `src/game/hud/round-result-view.ts`
- `src/game/scenes/Arena.ts`
- `src/game/scenes/Cinematic.ts`
- `src/game/scenes/replay-as-played.dom.test.ts`
- `src/game/hud/round-view.test.ts`
- `src/game/scenes/cinematic-pad.dom.test.ts`
