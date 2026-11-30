---
status: done
added: 2026-11-30
---

# Hook the stage music player into the Arena

`StageMusicPlayer` exists (see [stage-music-play](../brainstorm/stage-music-play.md)) but nothing starts it. Wire it in `src/game/scenes/arena-setup.ts` after `createArenaAudio`: map the chosen stage to a `MusicElement`, `start()` after unlock, `tick()` from the scene update, `dispose()` on shutdown, KO cut via `dispose()`. Needs an e2e probe check (no new player-facing words).

Done: shipped, merge 4fbb38eff (stage-music-hook).
