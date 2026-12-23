---
status: done
added: 2026-12-23
priority: low
---
# Arena Restart blocks the main thread about 5 s on the PC

The pause-menu Restart click returns after about 4.8 s on the PC (SwiftShader) because the restart rebuilds the arena scene synchronously (found by e2e-pause-menu-restart-trim-1223). Check whether the rebuild could reuse loaded hero sheets or the scene instead of a full rebuild; the e2e test (tests/e2e/pause-menu.spec.ts, Restart) would drop from about 12 s to about 6 s.

## Findings (arena-restart-rebuild-cost-1223, 2026-12-23)

Cause: Restart (`#pauseRestart`) calls `launch.onRestart` (src/game/scenes/arena-input.ts:86), which is `startBattle` in src/game/app/arcade-versus.ts (also training-setup.ts and tutorial.ts). `startBattle` runs `show()`, which does `destroyGame` on the old game, then `buildBattle` calls `createGame` (src/game/boot/phaser-config.ts). So Restart is a full teardown plus a new `Phaser.Game`: a new WebGL context (SwiftShader compile), Boot and Preload scenes run again, and every texture and hero sheet is loaded and uploaded again, then Arena and Hud are rebuilt. Nothing is re-generated on top of that; the whole cost is the game lifecycle, not a redundant step inside the scene.

Why no cheap fix: reusing the game means `game.scene.stop(ARENA)` and `start(ARENA, newLaunch)` on the same game. That changes who owns the game handle (`game` in arcade-versus, `onGame`, `destroyGame`, epoch guards), the three callers above, the Hud and Cinematic scene lifecycle, the arena-teardown contract and probe/`__TTE__` wiring, and the per-pick hero sheets that Preload loads for the first launch only. That is well over 3 files and needs its own design and e2e coverage; it was not attempted. No code changed, so no before/after e2e timing was taken (the 4.8 s figure above is the recorded baseline).

Follow-up shape if wanted: an `ArenaHost.restart(launch)` that keeps the Game, stops Arena/Hud, clears per-match state and starts them again, with a dom test counting `createGame` calls across a Restart (expect 1) and a spec timing Restart. Medium size, touches arcade-versus, arena-teardown, phaser-config.

## Outcome

Investigated; not cheap (see Findings). Documented only, no code change. Priority stays low.
