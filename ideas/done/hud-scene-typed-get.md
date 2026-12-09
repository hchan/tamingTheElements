---
status: done
added: 2026-12-08
sim: no
size: S
---

# Type the HUD scene lookups in arena-probe and arena-feeds

Remove the 6 `scene.scene.get(HUD_SCENE) as unknown as {...}` double casts in src/game/scenes/arena-probe.ts and arena-feeds.ts; use a type-only `import type { Hud } from './Hud'`.
