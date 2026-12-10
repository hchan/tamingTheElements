---
status: done
priority: low
added: 2026-12-10
---

# Loading screen splash backdrop

Parent: [online-lobby-backdrops-slot](../brainstorm/online-lobby-backdrops-slot.md). `loading` added to `SplashSlot`; `showLoadingOrWebglError` (src/game/app/arcade-versus.ts) calls `screenBackdrop(heading, 'loading')`; `#battle > .heading[data-splash="loading"]` in src/ui/styles/screen-backdrop.css reuses the Credits/Settings scrim and solid gold fill. The WebGL error path is unchanged. Dom test in src/game/app/arcade-versus.dom.test.ts; screenshot spec tests/e2e/loading-splash-shot.spec.ts.
