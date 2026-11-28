---
status: done
added: 2026-11-27
---

# Merge gap game-layer test branches (app, audio, fx, data)

Test-only unit tests under src/game, no production code. Touches src/core or goldens: no. Shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md): no. Duplicates: none.

- wt-gap-app7 (f44646dc, queued): first-run-hint pure helpers.
- wt-gap-app12 (c3c65239, queued): slotIndex.
- wt-gap-app14 (9df1c4fb, queued): gem-powerup, online and tour constants.
- wt-gap-aud5 (c82c0c6e, queued): element-sfx VOICES and createSynth.
- wt-gap-aud6 (181f3e66, UNQUEUED): ReloadChime.
- wt-gap-fx10 (1444a8b2, queued): snagLash, keepInView, cleanseProgress, ccHidesGround.
- wt-gap-data (deb1905f, UNQUEUED): sheet-spec entryFrame and entryBox.

Next step: merge via merge:queue; enqueue the two unqueued ones first.

Shipped: cherry-picked 5 gap test commits (app12, app14, aud5, aud6, fx10) onto wt-merge-game; app7 and data were already on main (gap-plat2 covers entryFrame/entryBox).
