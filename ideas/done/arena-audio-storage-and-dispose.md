---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Arena audio: guarded storage read and gain-node dispose

1. createSceneAudio read window.localStorage directly (SecurityError escapes Arena.create); use safeLocalStorage().
2. AudioManager created 4 gain nodes per Arena create that were never disconnected; add AudioManager.dispose, called from ArenaAudio.dispose.
