---
status: done
sim: no
size: S
added: 2026-12-08
---

# character-view floor state split

Move the module-level floor state (brightFloor, floorElement and setters) out of src/game/views/character-view.ts into a leaf src/game/views/floor-state.ts with getters; character-view re-exports the existing names.
