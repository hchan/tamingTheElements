---
status: done
sim: no
size: S
added: 2026-12-08
---

# First-run hint: name the scene status constant

`afterArenaCreate` in `src/game/app/first-run-hint.ts` compares `scene.sys.settings.status < 4`, a magic number (4 = CREATING, 5 = RUNNING). Add a pure exported `arenaCreatePending(status)` with a named `SCENE_STATUS_CREATING = 4` and use it there, without importing the Phaser value. Behaviour is unchanged; unit cases cover statuses 0-5.
