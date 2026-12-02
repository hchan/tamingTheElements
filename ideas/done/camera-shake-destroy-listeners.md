---
status: done
added: 2026-12-01
source: scout c4 refill8a
sim: no
size: S
---

# Camera shake listeners also removed on scene destroy

`src/game/fx/camera-shake.ts` removed its prerender/postrender listeners only on scene 'shutdown'; siblings (aim-view.ts, arena-pan.ts) also handle 'destroy', which game.destroy emits on a running scene. Fix: one idempotent cleanup bound to both events, each removing the other.
