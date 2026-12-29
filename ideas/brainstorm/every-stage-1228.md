---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# Arcade stage particles, music and spoken stage lines do not always follow the stage on screen.

Found by reading the code. In an Arcade fight the drifting particles and the music follow the player's hero element,
not the drawn stage (nor the Void against the Void boss), and the Void fight speaks "The stage is fire.".

## Files

- `src/game/scenes/arena-setup.ts`
- `src/game/scenes/arena-logic.ts`
- `src/game/fx/stage-ambient-view.ts`
- `src/game/audio/stage-music-hook.ts`
- `src/game/fx/terrain-fx.ts`
- `src/game/fx/terrain-view.ts`
