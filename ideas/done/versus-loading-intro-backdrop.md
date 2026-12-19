---
status: done
added: 2026-12-10
priority: medium
sim: no
---

# Versus Loading heading wears the arena-intro art

Parent: [splash-and-montage-art](../in-progress/splash-and-montage-art.md) (S6, arena-intro wiring). The `intro` group in splash.json has no user. When the Versus pick has a stage, the Loading heading uses `applyBackdrop(heading, 'intro', stage)`; Random keeps the rotating loading splash. Files: src/game/platform/splash-art.ts, src/game/app/arcade-versus.ts, src/ui/styles/screen-backdrop.css. Test: arcade-versus.dom.test.ts.
