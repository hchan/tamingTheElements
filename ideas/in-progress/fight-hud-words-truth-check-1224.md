---
status: in-progress
added: 2026-12-24
priority: medium
class: bug
Sim: no
---

# In-fight HUD words truth check

Check that every sentence, number, key name and label a player reads or hears during a fight is true of the game as
built (`src/game/hud/**` and the in-fight words in `src/game/app/**`). Fix only what is proven wrong, with a unit or dom
test seen failing first.
