---
status: done
added: 2026-12-08
priority: low
sim: no
size: S
---

# Share TINT_FILL next to TINT_MULTIPLY

Export `TINT_FILL = 1` from `src/game/views/character-view-parts.ts` and import it in `projectile-view.ts` and `hud/tag-view-draw.ts`, deleting the local copies. `fx/echo-afterimage.ts` is out of scope. Pinned in `character-view-parts.test.ts`.
