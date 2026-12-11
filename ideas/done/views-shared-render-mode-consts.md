---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share render-mode constants in views

Delete the local `BLEND_ADD` in projectile-view.ts and pose-vfx.ts (import from `../fx/blend`) and the local `TINT_MULTIPLY` in projectile-view.ts (import from `./character-view-parts`).
