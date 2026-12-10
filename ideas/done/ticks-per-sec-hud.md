---
status: done
sim: no
size: S
added: 2026-12-08
---

# Reuse TICKS_PER_SEC / ceilSecs in HUD files

Remove local `1000 / TICK_MS` copies in foe-tray, gem-buff-model, tag-fx and training-panel-model; import `TICKS_PER_SEC` / `ceilSecs` from `src/game/hud/stun-secs.ts`. Output strings unchanged.
