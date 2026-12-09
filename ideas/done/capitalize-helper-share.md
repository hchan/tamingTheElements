---
status: done
sim: no
size: S
added: 2026-12-08
---

# Share one `cap` helper

`s.charAt(0).toUpperCase() + s.slice(1)` was copied in wiki, guide, tour-title-card, hero-info and hud/bars. One `cap` in `src/game/platform/text.ts` (the only place src/ui and src/game/hud may both import).
